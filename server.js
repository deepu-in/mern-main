import express from 'express';
import path from 'path';
import bcrypt from 'bcryptjs';
import { createServer as createViteServer } from 'vite';
import { dbInstance } from './server/db.js';
import { generateToken, authenticateToken, requireAdmin } from './server/auth.js';
import { GoogleGenAI } from '@google/genai';

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Use body parser with generous limit to support base64 image uploads safely
  app.use(express.json({ limit: '15mb' }));
  app.use(express.urlencoded({ limit: '15mb', extended: true }));

  // ==========================================
  // 1. PUBLIC AUTHENTICATION ENDPOINTS
  // ==========================================

  // Register a new student
  app.post('/api/auth/register', async (req, res) => {
    const { name, email, password } = req.body;

    if (!name || !email || !password) {
      res.status(400).json({ error: 'Please provide all required fields (name, email, password).' });
      return;
    }

    if (!email.endsWith('.edu') && !email.includes('@college')) {
      res.status(400).json({ error: 'Please register with a valid college email address (ending with .edu).' });
      return;
    }

    const existingUser = await dbInstance.getUserByEmail(email);
    if (existingUser) {
      res.status(400).json({ error: 'A user with this email address already exists.' });
      return;
    }

    const passwordHash = bcrypt.hashSync(password, 10);
    const id = 'user_' + Date.now();
    const newUser = await dbInstance.createUser({
      id,
      email: email.toLowerCase(),
      name,
      role: 'student', // default registration is student
      banned: false,
      createdAt: new Date().toISOString(),
      passwordHash
    });

    const token = generateToken({
      id: newUser.id,
      email: newUser.email,
      name: newUser.name,
      role: newUser.role
    });

    res.status(201).json({
      token,
      user: {
        id: newUser.id,
        email: newUser.email,
        name: newUser.name,
        role: newUser.role,
        banned: newUser.banned,
        createdAt: newUser.createdAt
      }
    });
  });

  // Login existing user
  app.post('/api/auth/login', async (req, res) => {
    const { email, password } = req.body;

    if (!email || !password) {
      res.status(400).json({ error: 'Please provide email and password.' });
      return;
    }

    const user = await dbInstance.getUserByEmail(email);
    if (!user) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    if (user.banned) {
      res.status(403).json({ error: 'This account has been suspended by an administrator.' });
      return;
    }

    const isMatch = bcrypt.compareSync(password, user.passwordHash);
    if (!isMatch) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const token = generateToken({
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role
    });

    res.json({
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        banned: user.banned,
        createdAt: user.createdAt
      }
    });
  });

  // ==========================================
  // 2. ITEMS ENDPOINTS
  // ==========================================

  // List all items (guests can access too if we make authentication optional here)
  app.get('/api/items', async (req, res) => {
    const { type, category, location, search, reportedBy } = req.query;
    let items = await dbInstance.getItems();

    // Filtering logic
    if (type) {
      items = items.filter(i => i.type === type);
    }
    if (category) {
      items = items.filter(i => i.category.toLowerCase() === category.toLowerCase());
    }
    if (location) {
      items = items.filter(i => i.location.toLowerCase() === location.toLowerCase());
    }
    if (reportedBy) {
      items = items.filter(i => i.reportedBy === reportedBy);
    }
    if (search) {
      const q = search.toLowerCase();
      items = items.filter(i => 
        i.title.toLowerCase().includes(q) || 
        i.description.toLowerCase().includes(q)
      );
    }

    // Sort items by post date descending
    items.sort((a, b) => new Date(b.datePosted).getTime() - new Date(a.datePosted).getTime());

    res.json(items);
  });

  // Get single item
  app.get('/api/items/:id', async (req, res) => {
    const item = await dbInstance.getItemById(req.params.id);
    if (!item) {
      res.status(404).json({ error: 'Item not found.' });
      return;
    }
    res.json(item);
  });

  // Report a new item (Requires authenticated user)
  app.post('/api/items', authenticateToken, async (req, res) => {
    const { title, description, type, category, location, imageUrl } = req.body;

    if (!title || !description || !type || !category || !location) {
      res.status(400).json({ error: 'Missing required item information fields.' });
      return;
    }

    const newItem = {
      id: 'item_' + Date.now(),
      title,
      description,
      type,
      category,
      location,
      datePosted: new Date().toISOString(),
      reportedBy: req.user.id,
      reportedByName: req.user.name,
      imageUrl: imageUrl || '',
      status: 'active',
      verified: false, // Default unverified, admin approves
      recoveredBy: null,
      resolvedAt: null
    };

    const savedItem = await dbInstance.createItem(newItem);

    // ==========================================
    // AUTOMATED MATCHMAKER DETECTION & INITIAL CHAT
    // ==========================================
    try {
      const allItems = await dbInstance.getItems() || [];
      const matches = allItems.filter(item => {
        if (item.id === savedItem.id) return false;
        if (item.status !== 'active') return false;
        if (item.reportedBy === savedItem.reportedBy) return false;
        if (item.type === savedItem.type) return false; // Opposite types only (lost vs found)
        if (item.category !== savedItem.category) return false; // Same category

        // Clean location strings to check overlap
        const cleanLocationA = savedItem.location.toLowerCase().replace(/[^a-z0-9]/g, '');
        const cleanLocationB = item.location.toLowerCase().replace(/[^a-z0-9]/g, '');
        const locMatch = cleanLocationA.includes(cleanLocationB) || cleanLocationB.includes(cleanLocationA);

        // Keywords overlap
        const stopWords = new Set(['the', 'with', 'your', 'that', 'from', 'this', 'have', 'lost', 'found', 'item', 'some', 'near', 'left', 'blue', 'black', 'gold', 'case', 'mini', 'plus', 'silver', 'grey', 'gray']);
        const getWords = (str) => {
          return str.toLowerCase()
            .replace(/[^a-z0-9\s]/g, '')
            .split(/\s+/)
            .filter(w => w.length >= 3 && !stopWords.has(w));
        };

        const wordsA = getWords(savedItem.title);
        const wordsB = getWords(item.title);
        const hasKeywordOverlap = wordsA.some(w => wordsB.includes(w));

        return locMatch || hasKeywordOverlap;
      });

      for (const matchedItem of matches) {
        // 1. Notify the new reporter
        await dbInstance.createNotification({
          id: `match_notif_new_item_${matchedItem.id}_${Date.now()}`,
          userId: savedItem.reportedBy,
          title: `Matchmaker Match Found! 🔍`,
          message: `Your reported "${savedItem.title}" matches "${matchedItem.title}" reported by ${matchedItem.reportedByName} at ${matchedItem.location}! Tap to coordinate.`,
          read: false,
          createdAt: new Date().toISOString(),
          type: 'match'
        });

        // 2. Notify the existing reporter
        await dbInstance.createNotification({
          id: `match_notif_old_item_${savedItem.id}_${Date.now()}`,
          userId: matchedItem.reportedBy,
          title: `Matchmaker Match Found! 🔍`,
          message: `A new matching item was reported: "${savedItem.title}" reported by ${savedItem.reportedByName} at ${savedItem.location}! Tap to coordinate.`,
          read: false,
          createdAt: new Date().toISOString(),
          type: 'match'
        });

        // 3. Auto-initialize messaging thread
        const receiverUser = await dbInstance.getUserById(matchedItem.reportedBy);
        if (receiverUser) {
          const lostItem = savedItem.type === 'lost' ? savedItem : matchedItem;
          const foundItem = savedItem.type === 'found' ? savedItem : matchedItem;

          const introText = `🤖 [CampusTrace Matchmaker]: Potential match detected!

• Lost Item: "${lostItem.title}" (reported by ${lostItem.reportedByName})
• Found Item: "${foundItem.title}" (reported by ${foundItem.reportedByName})
• Location Match: ${foundItem.location}

This safe direct message thread was automatically started to help you verify ownership details (color, brand, serial numbers) and arrange a secure return handoff! Please meet in a public campus space. 🏫`;

          await dbInstance.createMessage({
            id: 'msg_match_' + Date.now() + '_' + Math.floor(Math.random() * 100),
            itemId: savedItem.id,
            itemTitle: savedItem.title,
            senderId: savedItem.reportedBy,
            senderName: savedItem.reportedByName,
            receiverId: matchedItem.reportedBy,
            receiverName: receiverUser.name,
            text: introText,
            timestamp: new Date().toISOString()
          });
        }
      }
    } catch (matchErr) {
      console.error('Error running matchmaking engine:', matchErr);
    }

    res.status(201).json(savedItem);
  });

  // Update item status/recovered request (Student own item or Admin)
  app.put('/api/items/:id', authenticateToken, async (req, res) => {
    const { status, verified } = req.body;
    const item = await dbInstance.getItemById(req.params.id);

    if (!item) {
      res.status(404).json({ error: 'Item not found.' });
      return;
    }

    const isOwner = item.reportedBy === req.user.id;
    const isAdmin = req.user.role === 'admin';

    if (!isOwner && !isAdmin) {
      res.status(403).json({ error: 'Permission denied. You must be the reporter or an administrator.' });
      return;
    }

    const updates = {};

    // Handles marking as recovered (pending or approved depending on role)
    if (status) {
      if (status === 'recovered_pending_approval') {
        if (!isOwner && !isAdmin) {
          res.status(403).json({ error: 'Only the reporter can mark this as recovered.' });
          return;
        }
        updates.status = 'recovered_pending_approval';

        // Notify admins about the recovery approval request
        const users = await dbInstance.getUsers();
        users.filter(u => u.role === 'admin').forEach(async (admin) => {
          await dbInstance.createNotification({
            id: 'notif_admin_' + Date.now() + '_' + Math.floor(Math.random() * 100),
            userId: admin.id,
            title: 'Recovery Approval Request 🔑',
            message: `User ${req.user.name} requested recovery approval for item "${item.title}".`,
            read: false,
            createdAt: new Date().toISOString(),
            type: 'system'
          });
        });
      } else if (status === 'recovered') {
        if (!isAdmin) {
          res.status(403).json({ error: 'Only administrators can finalize recovery approvals.' });
          return;
        }
        updates.status = 'recovered';
        updates.resolvedAt = new Date().toISOString();

        // Notify the owner of approval
        await dbInstance.createNotification({
          id: 'notif_approve_' + Date.now(),
          userId: item.reportedBy,
          title: 'Recovery Approved! 🎉',
          message: `Your item "${item.title}" has been successfully verified as recovered.`,
          read: false,
          createdAt: new Date().toISOString(),
          type: 'system'
        });
      } else if (status === 'active') {
        updates.status = 'active';
        updates.resolvedAt = null;
      }
    }

    if (verified !== undefined) {
      if (!isAdmin) {
        res.status(403).json({ error: 'Only administrators can verify items.' });
        return;
      }
      updates.verified = verified;
    }

    const updatedItem = await dbInstance.updateItem(item.id, updates);
    res.json(updatedItem);
  });

  // Delete an item (Admin or Owner)
  app.delete('/api/items/:id', authenticateToken, async (req, res) => {
    const item = await dbInstance.getItemById(req.params.id);
    if (!item) {
      res.status(404).json({ error: 'Item not found.' });
      return;
    }

    const isOwner = item.reportedBy === req.user.id;
    const isAdmin = req.user.role === 'admin';

    if (!isOwner && !isAdmin) {
      res.status(403).json({ error: 'Permission denied. Only the owner or an admin can delete posts.' });
      return;
    }

    await dbInstance.deleteItem(req.params.id);
    res.json({ success: true, message: 'Post successfully deleted.' });
  });

  // ==========================================
  // 3. MESSAGING ENDPOINTS
  // ==========================================

  // Get all messages involving the current user
  app.get('/api/messages', authenticateToken, async (req, res) => {
    const userId = req.user.id;
    const allMessages = await dbInstance.getMessages();
    const messages = allMessages.filter(m => 
      m.senderId === userId || m.receiverId === userId
    );
    // Sort chronologically
    messages.sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
    res.json(messages);
  });

  // Send a message
  app.post('/api/messages', authenticateToken, async (req, res) => {
    const { itemId, receiverId, text } = req.body;

    if (!itemId || !receiverId || !text) {
      res.status(400).json({ error: 'Missing chat itemId, receiverId, or text message.' });
      return;
    }

    const item = await dbInstance.getItemById(itemId);
    if (!item) {
      res.status(404).json({ error: 'Linked item not found.' });
      return;
    }

    const receiver = await dbInstance.getUserById(receiverId);
    if (!receiver) {
      res.status(404).json({ error: 'Recipient user not found.' });
      return;
    }

    const newMessage = {
      id: 'msg_' + Date.now(),
      itemId,
      itemTitle: item.title,
      senderId: req.user.id,
      senderName: req.user.name,
      receiverId,
      receiverName: receiver.name,
      text,
      timestamp: new Date().toISOString()
    };

    const savedMsg = await dbInstance.createMessage(newMessage);
    res.status(201).json(savedMsg);
  });

  // ==========================================
  // 4. NOTIFICATIONS ENDPOINTS
  // ==========================================

  // Fetch notifications for the user
  app.get('/api/notifications', authenticateToken, async (req, res) => {
    res.json(await dbInstance.getUserNotifications(req.user.id));
  });

  // Mark a specific notification as read
  app.post('/api/notifications/:id/read', authenticateToken, async (req, res) => {
    const success = await dbInstance.markNotificationAsRead(req.params.id);
    res.json({ success });
  });

  // Mark all notifications as read
  app.post('/api/notifications/read-all', authenticateToken, async (req, res) => {
    const success = await dbInstance.markAllNotificationsAsRead(req.user.id);
    res.json({ success });
  });

  // ==========================================
  // 4.5. AI HELP CHAT ENDPOINTS
  // ==========================================
  app.post('/api/ai/help', async (req, res) => {
    const { message, history } = req.body;

    if (!message) {
      res.status(400).json({ error: 'Please provide a message.' });
      return;
    }

    const items = await dbInstance.getItems() || [];
    const activeItems = items.filter(i => i.status === 'active');
    const itemsSummary = activeItems.map(i => 
      `- [${i.type.toUpperCase()}] "${i.title}" in ${i.category} category. Last seen/found at: "${i.location}". Status: ${i.status}. (ID: ${i.id}, Filed by: ${i.reportedByName || 'User'}, Posted: ${new Date(i.datePosted).toLocaleDateString()})`
    ).join('\n');

    const systemInstruction = `You are the AI Help Assistant for the College Lost and Found Portal.
Your job is to assist students and staff in navigating the portal, coordinating item recoveries safely, and searching the database.

CURRENT ACTIVE ITEMS IN THE PORTAL DATABASE:
${itemsSummary || "No active items listed currently."}

PLATFORM FEATURES & INFORMATION:
1. Users must register with a valid college email address (ending in '.edu' or containing '@college').
2. Pre-seeded demo accounts:
   - System Admin: admin@college.edu (password: admin123)
   - Student (Alex): student@college.edu (password: student123)
3. "Lost" vs "Found": Students can file a report for lost or found items, optionally uploading a photograph.
4. "Verification": Items filed initially wait for Admin Verification.
5. "Recovery": Once the owner recovers their item (by coordinating with the finder), they can click "Mark as Recovered". This goes into "Pending Recovery Approval" status, which an administrator must approve to officially close the ticket.
6. "Messaging & Safety": Logged-in students can coordinate safe handoffs via direct chat. They are warned to meet in broad daylight, at public spots (e.g. Student Center or Library lobby), and never go alone.
7. "Admin Operations": Admins can verify items, suspend/moderate user accounts, and approve recovery requests in the Control Room.

TONE & STYLE:
- Be incredibly helpful, warm, and concise.
- If a user asks if a specific item is found/lost, search the "CURRENT ACTIVE ITEMS" above.
- If a matching item exists, guide them with its title, location, and its ID (e.g., item_123) and suggest they search or view it in the portal to send a message to coordinate recovery.
- If no matching item exists, offer to help them file a new report and remind them of what details are useful (color, brand, location).
- Advise them on safety when coordinating handoffs.`;

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      // Smart offline fallback: parse query keywords to scan the live db items
      const q = message.toLowerCase();
      const matches = activeItems.filter(i => 
        i.title.toLowerCase().includes(q) || 
        i.description.toLowerCase().includes(q) ||
        i.category.toLowerCase().includes(q) ||
        i.location.toLowerCase().includes(q)
      );

      let text = `⚙️ **Local Matchmaker Mode (Offline)**: To activate the advanced AI Lost & Found Helper with complete natural language reasoning, please configure your **GEMINI_API_KEY** in the top-right **Settings > Secrets** panel in AI Studio.\n\n`;
      
      if (matches.length > 0) {
        text += `However, I scanned our database and found **${matches.length}** active matches for you right now:\n\n` +
          matches.map(i => `📍 **[${i.type.toUpperCase()}] ${i.title}**\n   - **Category**: ${i.category}\n   - **Location**: ${i.location}\n   - **Reported by**: ${i.reportedByName}\n   - **Date**: ${new Date(i.datePosted).toLocaleDateString()}\n   - **Item ID**: \`${i.id}\`\n`).join('\n') +
          `\nTry searching the main list for these item IDs or clicking them to send a message to coordinate recovery! Let me know if you need any other help.`;
      } else {
        text += `I scanned our live database listings but didn't find any direct match for your query. Here is a quick guide on what to do:\n\n` +
          `1. **Looking for something?** Head to the **Filing** section to report your lost item.\n` +
          `2. **Found an item?** File a "Found Item" report with location and optional photograph.\n` +
          `3. **Coordinate Safely**: Meet in highly populated public locations like the Library Lobby or Student Center in daylight.\n\n` +
          `Once the **GEMINI_API_KEY** is configured, I can provide full smart suggestions, semantic matching, and custom guidance!`;
      }

      res.json({ text });
      return;
    }

    try {
      const ai = new GoogleGenAI({
        apiKey: apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build'
          }
        }
      });

      const formattedHistory = (history || []).map(h => ({
        role: h.role === 'model' || h.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: h.text || h.message }]
      }));

      const response = await ai.models.generateContent({
        model: 'gemini-3.5-flash',
        contents: [
          ...formattedHistory,
          {
            role: 'user',
            parts: [{ text: message }]
          }
        ],
        config: {
          systemInstruction: systemInstruction,
          temperature: 0.7
        }
      });

      res.json({ text: response.text });
    } catch (err) {
      console.error('Error invoking Gemini:', err);
      res.status(500).json({ error: 'AI Help is currently offline or encountered an error.' });
    }
  });

  // ==========================================
  // 5. ADMIN CONTROL ENDPOINTS
  // ==========================================

  // Get Admin statistics
  app.get('/api/admin/stats', authenticateToken, requireAdmin, async (req, res) => {
    const items = await dbInstance.getItems();
    const users = await dbInstance.getUsers();

    const stats = {
      totalItems: items.length,
      lostItems: items.filter(i => i.type === 'lost').length,
      foundItems: items.filter(i => i.type === 'found').length,
      recoveredItems: items.filter(i => i.status === 'recovered').length,
      unverifiedItems: items.filter(i => !i.verified).length,
      totalUsers: users.length
    };

    res.json(stats);
  });

  // Get All users (For admin management)
  app.get('/api/admin/users', authenticateToken, requireAdmin, async (req, res) => {
    // Strip passwords before returning
    const allUsers = await dbInstance.getUsers();
    const safeUsers = allUsers.map(({ passwordHash, ...rest }) => rest);
    res.json(safeUsers);
  });

  // Modify user role (Admin only)
  app.put('/api/admin/users/:id/role', authenticateToken, requireAdmin, async (req, res) => {
    const { role } = req.body;
    if (!role || !['student', 'admin', 'guest'].includes(role)) {
      res.status(400).json({ error: 'Invalid role specified.' });
      return;
    }

    const updated = await dbInstance.updateUser(req.params.id, { role });
    if (!updated) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }

    res.json({ success: true, message: `Successfully updated user role to ${role}.` });
  });

  // Ban or Activate a user (Admin only)
  app.put('/api/admin/users/:id/ban', authenticateToken, requireAdmin, async (req, res) => {
    const { banned } = req.body;
    if (banned === undefined) {
      res.status(400).json({ error: 'Missing banned status.' });
      return;
    }

    const updated = await dbInstance.updateUser(req.params.id, { banned });
    if (!updated) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }

    res.json({ success: true, message: `Successfully ${banned ? 'suspended' : 'activated'} user account.` });
  });

  // Directly verify an item
  app.post('/api/admin/verify-item/:id', authenticateToken, requireAdmin, async (req, res) => {
    const updated = await dbInstance.updateItem(req.params.id, { verified: true });
    if (!updated) {
      res.status(404).json({ error: 'Item not found.' });
      return;
    }
    res.json({ success: true, message: 'Item verified successfully.', item: updated });
  });

  // Directly approve a recovered item
  app.post('/api/admin/approve-recovered/:id', authenticateToken, requireAdmin, async (req, res) => {
    const item = await dbInstance.getItemById(req.params.id);
    if (!item) {
      res.status(404).json({ error: 'Item not found.' });
      return;
    }

    const updated = await dbInstance.updateItem(req.params.id, { 
      status: 'recovered',
      resolvedAt: new Date().toISOString()
    });

    // Notify user
    await dbInstance.createNotification({
      id: 'notif_approve_admin_' + Date.now(),
      userId: item.reportedBy,
      title: 'Recovery Approved! 🎉',
      message: `Your item "${item.title}" recovery has been approved by admin.`,
      read: false,
      createdAt: new Date().toISOString(),
      type: 'system'
    });

    res.json({ success: true, message: 'Item recovery approved successfully.', item: updated });
  });

  // ==========================================
  // VITE DEVELOPMENT MIDDLEWARE OR PRODUCTION STATIC SERVING
  // ==========================================
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server is running securely on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((error) => {
  console.error("Critical error starting full-stack server:", error);
});
