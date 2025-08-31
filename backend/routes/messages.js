const express = require('express');
const { body, validationResult } = require('express-validator');
const Message = require('../models/Message');
const Book = require('../models/Book');
const User = require('../models/User');
const { auth } = require('../middleware/auth');

const router = express.Router();

// @route   GET /api/messages/conversations
// @desc    Get user's conversations
// @access  Private
router.get('/conversations', auth, async (req, res) => {
  try {
    const userId = req.user._id;

    const conversations = await Message.aggregate([
      {
        $match: {
          $or: [{ sender: userId }, { receiver: userId }]
        }
      },
      {
        $sort: { createdAt: -1 }
      },
      {
        $group: {
          _id: {
            book: '$book',
            otherUser: {
              $cond: {
                if: { $eq: ['$sender', userId] },
                then: '$receiver',
                else: '$sender'
              }
            }
          },
          lastMessage: { $first: '$$ROOT' },
          unreadCount: {
            $sum: {
              $cond: {
                if: {
                  $and: [
                    { $eq: ['$receiver', userId] },
                    { $eq: ['$isRead', false] }
                  ]
                },
                then: 1,
                else: 0
              }
            }
          }
        }
      },
      {
        $lookup: {
          from: 'books',
          localField: '_id.book',
          foreignField: '_id',
          as: 'book'
        }
      },
      {
        $lookup: {
          from: 'users',
          localField: '_id.otherUser',
          foreignField: '_id',
          as: 'otherUser'
        }
      },
      {
        $unwind: '$book'
      },
      {
        $unwind: '$otherUser'
      },
      {
        $project: {
          book: {
            _id: '$book._id',
            title: '$book.title',
            images: '$book.images',
            price: '$book.price',
            isAvailable: '$book.isAvailable'
          },
          otherUser: {
            _id: '$otherUser._id',
            name: '$otherUser.name',
            city: '$otherUser.city'
          },
          lastMessage: {
            content: '$lastMessage.content',
            createdAt: '$lastMessage.createdAt',
            sender: '$lastMessage.sender'
          },
          unreadCount: 1
        }
      },
      {
        $sort: { 'lastMessage.createdAt': -1 }
      }
    ]);

    res.json({ conversations });
  } catch (error) {
    console.error('Get conversations error:', error);
    res.status(500).json({ message: 'Server error while fetching conversations' });
  }
});

// @route   GET /api/messages/:bookId
// @desc    Get messages for a specific book
// @access  Private
router.get('/:bookId', auth, async (req, res) => {
  try {
    const { bookId } = req.params;
    const { page = 1, limit = 50 } = req.query;

    // Verify book exists and user has access
    const book = await Book.findById(bookId).populate('seller', 'name');
    if (!book) {
      return res.status(404).json({ message: 'Book not found' });
    }

    const userId = req.user._id;
    const skip = (parseInt(page) - 1) * parseInt(limit);

    // Get messages between user and book seller
    const messages = await Message.find({
      book: bookId,
      $or: [
        { sender: userId, receiver: book.seller._id },
        { sender: book.seller._id, receiver: userId }
      ]
    })
    .populate('sender', 'name')
    .populate('receiver', 'name')
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(parseInt(limit))
    .lean();

    // Mark messages as read if user is the receiver
    await Message.updateMany(
      {
        book: bookId,
        receiver: userId,
        isRead: false
      },
      {
        isRead: true,
        readAt: new Date()
      }
    );

    // Reverse to show oldest first
    messages.reverse();

    res.json({
      messages,
      book: {
        _id: book._id,
        title: book.title,
        images: book.images,
        price: book.price,
        seller: book.seller
      }
    });
  } catch (error) {
    console.error('Get messages error:', error);
    if (error.name === 'CastError') {
      return res.status(404).json({ message: 'Book not found' });
    }
    res.status(500).json({ message: 'Server error while fetching messages' });
  }
});

// @route   POST /api/messages
// @desc    Send a message
// @access  Private
router.post('/', auth, [
  body('bookId').isMongoId().withMessage('Valid book ID is required'),
  body('content').trim().isLength({ min: 1, max: 1000 }).withMessage('Message content is required and must be less than 1000 characters')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { bookId, content } = req.body;
    const senderId = req.user._id;

    // Verify book exists
    const book = await Book.findById(bookId).populate('seller', 'name');
    if (!book) {
      return res.status(404).json({ message: 'Book not found' });
    }

    // Prevent seller from messaging themselves
    if (book.seller._id.toString() === senderId.toString()) {
      return res.status(400).json({ message: 'You cannot message yourself about your own book' });
    }

    const receiverId = book.seller._id;

    // Create message
    const message = new Message({
      book: bookId,
      sender: senderId,
      receiver: receiverId,
      content: content.trim()
    });

    await message.save();
    await message.populate([
      { path: 'sender', select: 'name' },
      { path: 'receiver', select: 'name' }
    ]);

    res.status(201).json({
      message: 'Message sent successfully',
      data: message
    });
  } catch (error) {
    console.error('Send message error:', error);
    res.status(500).json({ message: 'Server error while sending message' });
  }
});

// @route   PUT /api/messages/:messageId/read
// @desc    Mark message as read
// @access  Private
router.put('/:messageId/read', auth, async (req, res) => {
  try {
    const message = await Message.findById(req.params.messageId);
    
    if (!message) {
      return res.status(404).json({ message: 'Message not found' });
    }

    // Only receiver can mark message as read
    if (message.receiver.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized to mark this message as read' });
    }

    if (!message.isRead) {
      message.isRead = true;
      message.readAt = new Date();
      await message.save();
    }

    res.json({ message: 'Message marked as read' });
  } catch (error) {
    console.error('Mark message as read error:', error);
    res.status(500).json({ message: 'Server error while marking message as read' });
  }
});

// @route   GET /api/messages/unread/count
// @desc    Get unread messages count
// @access  Private
router.get('/unread/count', auth, async (req, res) => {
  try {
    const unreadCount = await Message.countDocuments({
      receiver: req.user._id,
      isRead: false
    });

    res.json({ unreadCount });
  } catch (error) {
    console.error('Get unread count error:', error);
    res.status(500).json({ message: 'Server error while fetching unread count' });
  }
});

module.exports = router;
