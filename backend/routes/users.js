const express = require('express');
const { body, validationResult } = require('express-validator');
const User = require('../models/User');
const Book = require('../models/Book');
const Message = require('../models/Message');
const { auth } = require('../middleware/auth');

const router = express.Router();

// @route   GET /api/users/profile
// @desc    Get user profile
// @access  Private
router.get('/profile', auth, async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('-password');
    res.json({ user });
  } catch (error) {
    console.error('Get profile error:', error);
    res.status(500).json({ message: 'Server error while fetching profile' });
  }
});

// @route   PUT /api/users/profile
// @desc    Update user profile
// @access  Private
router.put('/profile', auth, [
  body('name').optional().trim().isLength({ min: 2, max: 50 }).withMessage('Name must be between 2 and 50 characters'),
  body('city').optional().trim().isLength({ min: 2, max: 50 }).withMessage('City must be between 2 and 50 characters'),
  body('pincode').optional().matches(/^[1-9][0-9]{5}$/).withMessage('Please enter a valid 6-digit pincode'),
  body('phone').optional().matches(/^[6-9]\d{9}$/).withMessage('Please enter a valid 10-digit mobile number')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const allowedUpdates = ['name', 'city', 'pincode', 'phone'];
    const updates = {};
    
    allowedUpdates.forEach(field => {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    });

    const user = await User.findByIdAndUpdate(
      req.user._id,
      updates,
      { new: true, runValidators: true }
    ).select('-password');

    res.json({
      message: 'Profile updated successfully',
      user
    });
  } catch (error) {
    console.error('Update profile error:', error);
    res.status(500).json({ message: 'Server error while updating profile' });
  }
});

// @route   GET /api/users/dashboard
// @desc    Get user dashboard data
// @access  Private
router.get('/dashboard', auth, async (req, res) => {
  try {
    const userId = req.user._id;

    // Get user's listings
    const myListings = await Book.find({ seller: userId })
      .sort({ createdAt: -1 })
      .lean();

    // Get saved books
    const user = await User.findById(userId).populate({
      path: 'savedBooks',
      populate: {
        path: 'seller',
        select: 'name city'
      }
    });

    // Get recent messages (conversations)
    const recentMessages = await Message.aggregate([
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
            images: '$book.images'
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
      },
      {
        $limit: 10
      }
    ]);

    // Calculate statistics
    const stats = {
      totalListings: myListings.length,
      activeListings: myListings.filter(book => book.isAvailable && !book.isSold).length,
      soldListings: myListings.filter(book => book.isSold).length,
      totalViews: myListings.reduce((sum, book) => sum + book.views, 0),
      savedBooks: user.savedBooks.length,
      totalMessages: recentMessages.reduce((sum, conv) => sum + conv.unreadCount, 0)
    };

    res.json({
      stats,
      myListings: myListings.slice(0, 5), // Recent 5 listings
      savedBooks: user.savedBooks.slice(0, 5), // Recent 5 saved books
      recentMessages
    });
  } catch (error) {
    console.error('Get dashboard error:', error);
    res.status(500).json({ message: 'Server error while fetching dashboard data' });
  }
});

// @route   GET /api/users/listings
// @desc    Get user's book listings
// @access  Private
router.get('/listings', auth, async (req, res) => {
  try {
    const { page = 1, limit = 10, status = 'all' } = req.query;

    let filter = { seller: req.user._id };
    
    if (status === 'active') {
      filter.isAvailable = true;
      filter.isSold = false;
    } else if (status === 'sold') {
      filter.isSold = true;
    } else if (status === 'inactive') {
      filter.isAvailable = false;
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);

    const [listings, totalListings] = await Promise.all([
      Book.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(parseInt(limit))
        .lean(),
      Book.countDocuments(filter)
    ]);

    res.json({
      listings,
      pagination: {
        currentPage: parseInt(page),
        totalPages: Math.ceil(totalListings / parseInt(limit)),
        totalListings,
        hasNext: skip + parseInt(limit) < totalListings,
        hasPrev: parseInt(page) > 1
      }
    });
  } catch (error) {
    console.error('Get listings error:', error);
    res.status(500).json({ message: 'Server error while fetching listings' });
  }
});

// @route   GET /api/users/saved
// @desc    Get user's saved books
// @access  Private
router.get('/saved', auth, async (req, res) => {
  try {
    const { page = 1, limit = 10 } = req.query;
    const skip = (parseInt(page) - 1) * parseInt(limit);

    const user = await User.findById(req.user._id)
      .populate({
        path: 'savedBooks',
        populate: {
          path: 'seller',
          select: 'name city'
        },
        options: {
          sort: { createdAt: -1 },
          skip: skip,
          limit: parseInt(limit)
        }
      });

    const totalSaved = user.savedBooks.length;

    res.json({
      savedBooks: user.savedBooks,
      pagination: {
        currentPage: parseInt(page),
        totalPages: Math.ceil(totalSaved / parseInt(limit)),
        totalSaved,
        hasNext: skip + parseInt(limit) < totalSaved,
        hasPrev: parseInt(page) > 1
      }
    });
  } catch (error) {
    console.error('Get saved books error:', error);
    res.status(500).json({ message: 'Server error while fetching saved books' });
  }
});

// @route   POST /api/users/wishlist/:bookId
// @desc    Add book to wishlist
// @access  Private
router.post('/wishlist/:bookId', auth, async (req, res) => {
  try {
    const { bookId } = req.params;
    const userId = req.user._id;

    // Check if book exists
    const book = await Book.findById(bookId);
    if (!book) {
      return res.status(404).json({ message: 'Book not found' });
    }

    // Check if user is trying to add their own book
    if (book.seller.toString() === userId.toString()) {
      return res.status(400).json({ message: 'You cannot add your own book to wishlist' });
    }

    // Check if book is already in wishlist
    const user = await User.findById(userId);
    if (user.savedBooks.includes(bookId)) {
      return res.status(400).json({ message: 'Book already in wishlist' });
    }

    // Add book to wishlist
    await User.findByIdAndUpdate(userId, {
      $addToSet: { savedBooks: bookId }
    });

    res.json({ message: 'Book added to wishlist successfully' });
  } catch (error) {
    console.error('Add to wishlist error:', error);
    res.status(500).json({ message: 'Server error while adding to wishlist' });
  }
});

// @route   GET /api/users/wishlist
// @desc    Get user's wishlist
// @access  Private
router.get('/wishlist', auth, async (req, res) => {
  try {
    const { page = 1, limit = 10 } = req.query;
    const skip = (parseInt(page) - 1) * parseInt(limit);

    const user = await User.findById(req.user._id)
      .populate({
        path: 'savedBooks',
        populate: {
          path: 'seller',
          select: 'name city'
        },
        options: {
          sort: { createdAt: -1 },
          skip: skip,
          limit: parseInt(limit)
        }
      });

    const totalSaved = user.savedBooks.length;

    res.json({
      wishlist: user.savedBooks,
      pagination: {
        currentPage: parseInt(page),
        totalPages: Math.ceil(totalSaved / parseInt(limit)),
        totalSaved,
        hasNext: skip + parseInt(limit) < totalSaved,
        hasPrev: parseInt(page) > 1
      }
    });
  } catch (error) {
    console.error('Get wishlist error:', error);
    res.status(500).json({ message: 'Server error while fetching wishlist' });
  }
});

// @route   DELETE /api/users/wishlist/:bookId
// @desc    Remove book from wishlist
// @access  Private
router.delete('/wishlist/:bookId', auth, async (req, res) => {
  try {
    const { bookId } = req.params;
    const userId = req.user._id;

    // Remove book from wishlist
    await User.findByIdAndUpdate(userId, {
      $pull: { savedBooks: bookId }
    });

    res.json({ message: 'Book removed from wishlist successfully' });
  } catch (error) {
    console.error('Remove from wishlist error:', error);
    res.status(500).json({ message: 'Server error while removing from wishlist' });
  }
});

module.exports = router;
