import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';

// Load environment variables (supports .env and .env.local)
dotenv.config();

const MONGO_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/campustrace';

// Connect to MongoDB
mongoose.connect(MONGO_URI)
  .then(() => {
    console.log('Connected to MongoDB successfully at:', MONGO_URI);
  })
  .catch(err => {
    console.error('MongoDB connection error:', err);
  });

// ==========================================
// MONGOOSE SCHEMAS & MODELS
// ==========================================

const userSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  email: { type: String, required: true, unique: true, lowercase: true },
  name: { type: String, required: true },
  role: { type: String, required: true, default: 'student' },
  banned: { type: Boolean, default: false },
  createdAt: { type: String, default: () => new Date().toISOString() },
  passwordHash: { type: String, required: true }
});

const itemSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  title: { type: String, required: true },
  description: { type: String, required: true },
  type: { type: String, required: true }, // 'lost' or 'found'
  category: { type: String, required: true },
  location: { type: String, required: true },
  datePosted: { type: String, default: () => new Date().toISOString() },
  reportedBy: { type: String, required: true },
  reportedByName: { type: String, required: true },
  imageUrl: { type: String, default: '' },
  status: { type: String, default: 'active' }, // 'active', 'recovered_pending_approval', 'recovered'
  verified: { type: Boolean, default: false },
  recoveredBy: { type: String, default: null },
  resolvedAt: { type: String, default: null }
});

const messageSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  itemId: { type: String, required: true },
  itemTitle: { type: String, required: true },
  senderId: { type: String, required: true },
  senderName: { type: String, required: true },
  receiverId: { type: String, required: true },
  receiverName: { type: String, required: true },
  text: { type: String, required: true },
  timestamp: { type: String, default: () => new Date().toISOString() }
});

const notificationSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  userId: { type: String, required: true },
  title: { type: String, required: true },
  message: { type: String, required: true },
  read: { type: Boolean, default: false },
  createdAt: { type: String, default: () => new Date().toISOString() },
  type: { type: String, required: true } // 'match', 'message', 'system'
});

export const User = mongoose.model('User', userSchema);
export const Item = mongoose.model('Item', itemSchema);
export const Message = mongoose.model('Message', messageSchema);
export const Notification = mongoose.model('Notification', notificationSchema);

// ==========================================
// DATABASE UTILITIES & CRUDS
// ==========================================

class MongoDatabase {
  constructor() {
    this.init();
  }

  async init() {
    try {
      // Small delay to let connection establish, then seed if empty
      setTimeout(async () => {
        try {
          await this.seedInitialData();
        } catch (seedErr) {
          console.error('Error during initial database seeding:', seedErr);
        }
      }, 1000);
    } catch (error) {
      console.error('Error initializing MongoDatabase:', error);
    }
  }

  async seedInitialData() {
    const userCount = await User.countDocuments();
    if (userCount > 0) {
      console.log('Database already has users. Skipping seeding.');
      return;
    }

    console.log('Seeding initial MongoDB database...');
    
    const adminPasswordHash = bcrypt.hashSync('admin123', 10);
    const studentPasswordHash = bcrypt.hashSync('student123', 10);
    const student2PasswordHash = bcrypt.hashSync('john123', 10);

    const seededUsers = [
      {
        id: 'user_admin',
        email: 'admin@college.edu',
        name: 'System Admin',
        role: 'admin',
        banned: false,
        createdAt: new Date().toISOString(),
        passwordHash: adminPasswordHash
      },
      {
        id: 'user_student1',
        email: 'student@college.edu',
        name: 'Alex Rivera',
        role: 'student',
        banned: false,
        createdAt: new Date().toISOString(),
        passwordHash: studentPasswordHash
      },
      {
        id: 'user_student2',
        email: 'john@college.edu',
        name: 'John Doe',
        role: 'student',
        banned: false,
        createdAt: new Date().toISOString(),
        passwordHash: student2PasswordHash
      }
    ];

    const seededItems = [
      {
        id: 'item_1',
        title: 'MacBook Air M2 Silver',
        description: 'Left a silver MacBook Air on the third-floor library desk. Has a blue sticker on the back.',
        type: 'lost',
        category: 'electronics',
        location: 'Library',
        datePosted: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
        reportedBy: 'user_student1',
        reportedByName: 'Alex Rivera',
        imageUrl: '',
        status: 'active',
        verified: true,
        recoveredBy: null,
        resolvedAt: null
      },
      {
        id: 'item_2',
        title: 'Sony WH-1000XM4 Headphones',
        description: 'Found black Sony over-ear noise canceling headphones sitting on a bench near the Student Center entrance.',
        type: 'found',
        category: 'electronics',
        location: 'Student Center',
        datePosted: new Date(Date.now() - 12 * 60 * 60 * 1000).toISOString(),
        reportedBy: 'user_student2',
        reportedByName: 'John Doe',
        imageUrl: '',
        status: 'active',
        verified: true,
        recoveredBy: null,
        resolvedAt: null
      },
      {
        id: 'item_3',
        title: 'Intro to Chemistry Textbook',
        description: 'Found a Chem 101 textbook in the Science Lab. Left inside Room 304 on one of the tables.',
        type: 'found',
        category: 'books',
        location: 'Science Lab',
        datePosted: new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString(),
        reportedBy: 'user_admin',
        reportedByName: 'System Admin',
        imageUrl: '',
        status: 'active',
        verified: true,
        recoveredBy: null,
        resolvedAt: null
      },
      {
        id: 'item_4',
        title: 'Leather Wallet with IDs',
        description: 'Lost a brown leather bi-fold wallet. It has my college student ID (Alex) inside.',
        type: 'lost',
        category: 'wallets',
        location: 'Cafeteria',
        datePosted: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
        reportedBy: 'user_student1',
        reportedByName: 'Alex Rivera',
        imageUrl: '',
        status: 'active',
        verified: false,
        recoveredBy: null,
        resolvedAt: null
      }
    ];

    const seededMessages = [
      {
        id: 'msg_1',
        itemId: 'item_2',
        itemTitle: 'Sony WH-1000XM4 Headphones',
        senderId: 'user_student1',
        senderName: 'Alex Rivera',
        receiverId: 'user_student2',
        receiverName: 'John Doe',
        text: 'Hello John! I believe those are my headphones. I lost them near the Student Center yesterday morning.',
        timestamp: new Date(Date.now() - 1 * 60 * 60 * 1000).toISOString()
      },
      {
        id: 'msg_2',
        itemId: 'item_2',
        itemTitle: 'Sony WH-1000XM4 Headphones',
        senderId: 'user_student2',
        senderName: 'John Doe',
        receiverId: 'user_student1',
        receiverName: 'Alex Rivera',
        text: 'Hi Alex! That matches the timeframe. Does your student ID or any custom sticker verify it?',
        timestamp: new Date(Date.now() - 45 * 60 * 1000).toISOString()
      }
    ];

    const seededNotifications = [
      {
        id: 'notif_1',
        userId: 'user_student1',
        title: 'Potential Match Found!',
        message: 'A Sony WH-1000XM4 Headphones was found at Student Center which matches your interest.',
        read: false,
        createdAt: new Date().toISOString(),
        type: 'match'
      }
    ];

    await User.insertMany(seededUsers);
    await Item.insertMany(seededItems);
    await Message.insertMany(seededMessages);
    await Notification.insertMany(seededNotifications);
    console.log('Seeded MongoDB database successfully.');
  }

  // --- Users CRUD ---
  async getUsers() {
    return await User.find({}).lean();
  }

  async getUserByEmail(email) {
    if (!email) return null;
    return await User.findOne({ email: email.toLowerCase() }).lean();
  }

  async getUserById(id) {
    if (!id) return null;
    return await User.findOne({ id }).lean();
  }

  async createUser(user) {
    const newUser = new User(user);
    await newUser.save();
    return newUser.toObject();
  }

  async updateUser(id, updates) {
    const updated = await User.findOneAndUpdate({ id }, { $set: updates }, { new: true }).lean();
    return updated || undefined;
  }

  // --- Items CRUD ---
  async getItems() {
    return await Item.find({}).lean();
  }

  async getItemById(id) {
    if (!id) return null;
    return await Item.findOne({ id }).lean();
  }

  async createItem(item) {
    const newItem = new Item(item);
    await newItem.save();
    
    // Background matchmaking
    this.checkAndGenerateMatches(newItem.toObject()).catch(err => {
      console.error('Error running automatic matchmaking:', err);
    });

    return newItem.toObject();
  }

  async updateItem(id, updates) {
    const updated = await Item.findOneAndUpdate({ id }, { $set: updates }, { new: true }).lean();
    return updated || undefined;
  }

  async deleteItem(id) {
    const result = await Item.deleteOne({ id });
    return result.deletedCount > 0;
  }

  // --- Messages CRUD ---
  async getMessages() {
    return await Message.find({}).lean();
  }

  async createMessage(msg) {
    const newMessage = new Message(msg);
    await newMessage.save();

    // Create an in-app match/notification for receiver
    await this.createNotification({
      id: 'notif_msg_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
      userId: msg.receiverId,
      title: 'New Message',
      message: `${msg.senderName} messaged you about "${msg.itemTitle}": "${msg.text.slice(0, 40)}${msg.text.length > 40 ? '...' : ''}"`,
      read: false,
      createdAt: new Date().toISOString(),
      type: 'message'
    });

    return newMessage.toObject();
  }

  // --- Notifications CRUD ---
  async getNotifications() {
    return await Notification.find({}).lean();
  }

  async getUserNotifications(userId) {
    return await Notification.find({ userId }).lean();
  }

  async createNotification(notif) {
    const newNotif = new Notification(notif);
    await newNotif.save();
    return newNotif.toObject();
  }

  async markNotificationAsRead(id) {
    const result = await Notification.updateOne({ id }, { $set: { read: true } });
    return result.modifiedCount > 0;
  }

  async markAllNotificationsAsRead(userId) {
    const result = await Notification.updateMany({ userId, read: false }, { $set: { read: true } });
    return result.modifiedCount > 0;
  }

  // --- Intelligent Auto-Matching System ---
  async checkAndGenerateMatches(newItem) {
    // Only check active items
    if (newItem.status !== 'active') return;

    // A lost item can match with active found items, and vice versa
    const targetType = newItem.type === 'lost' ? 'found' : 'lost';

    const items = await Item.find({ status: 'active', type: targetType }).lean();

    const matches = items.filter(item => 
      item.id !== newItem.id &&
      (
        // Match condition: Same category and location
        (item.category.toLowerCase() === newItem.category.toLowerCase() && 
         item.location.toLowerCase() === newItem.location.toLowerCase()) ||
        // Or closely matching title keywords
        this.areTitlesSimilar(item.title, newItem.title)
      )
    );

    for (const match of matches) {
      // Send notification to BOTH users
      // Notify the reporter of the new item
      await this.createNotification({
        id: `match_notif_${newItem.id}_${match.id}_${newItem.reportedBy}`,
        userId: newItem.reportedBy,
        title: 'Possible Match Detected! 🔍',
        message: `Your reported ${newItem.type} item "${newItem.title}" has a potential match: "${match.title}" reported at ${match.location}.`,
        read: false,
        createdAt: new Date().toISOString(),
        type: 'match'
      });

      // Notify the reporter of the matching existing item
      await this.createNotification({
        id: `match_notif_${newItem.id}_${match.id}_${match.reportedBy}`,
        userId: match.reportedBy,
        title: 'Possible Match Detected! 🔍',
        message: `Your reported ${match.type} item "${match.title}" has a potential match: "${newItem.title}" reported at ${newItem.location}.`,
        read: false,
        createdAt: new Date().toISOString(),
        type: 'match'
      });
    }
  }

  areTitlesSimilar(title1, title2) {
    const words1 = title1.toLowerCase().replace(/[^a-z0-9 ]/g, '').split(' ').filter(w => w.length > 3);
    const words2 = title2.toLowerCase().replace(/[^a-z0-9 ]/g, '').split(' ').filter(w => w.length > 3);
    
    // Check if any significant word matches
    for (const w1 of words1) {
      if (words2.includes(w1)) return true;
    }
    return false;
  }
}

export const dbInstance = new MongoDatabase();
