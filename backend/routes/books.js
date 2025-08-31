const express = require('express');
const { body, validationResult, query } = require('express-validator');
const Book = require('../models/Book');
const User = require('../models/User');
const { auth, optionalAuth } = require('../middleware/auth');
const { upload, handleMulterError } = require('../middleware/upload');

const router = express.Router();

// @route   GET /api/books
// @desc    Get all books with filters and search
// @access  Public
router.get('/', [
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
  query('limit').optional().isInt({ min: 1, max: 50 }).withMessage('Limit must be between 1 and 50'),
  query('minPrice').optional().isFloat({ min: 0 }).withMessage('Min price must be a positive number'),
  query('maxPrice').optional().isFloat({ min: 0 }).withMessage('Max price must be a positive number'),
  query('genre').optional().isIn(['Fiction', 'Non-Fiction', 'Mystery', 'Romance', 'Sci-Fi', 'Fantasy', 'Biography', 'History', 'Business', 'Self-Help', 'Academic', 'Children', 'Young Adult', 'Poetry', 'Drama', 'Other']).withMessage('Invalid genre'),
  query('condition').optional().isIn(['New', 'Like New', 'Good', 'Fair', 'Poor']).withMessage('Invalid condition')
], optionalAuth, async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const {
      page = 1,
      limit = 12,
      search,
      city,
      genre,
      condition,
      minPrice,
      maxPrice,
      sortBy = 'createdAt',
      sortOrder = 'desc'
    } = req.query;

    // Build filter object
    const filter = { isAvailable: true, isSold: false };

    if (search) {
      filter.$text = { $search: search };
    }

    if (city) {
      filter.city = new RegExp(city, 'i');
    }

    if (genre) {
      filter.genre = genre;
    }

    if (condition) {
      filter.condition = condition;
    }

    if (minPrice || maxPrice) {
      filter.price = {};
      if (minPrice) filter.price.$gte = parseFloat(minPrice);
      if (maxPrice) filter.price.$lte = parseFloat(maxPrice);
    }

    // Build sort object
    const sort = {};
    sort[sortBy] = sortOrder === 'asc' ? 1 : -1;

    // Execute query with pagination
    const skip = (parseInt(page) - 1) * parseInt(limit);
    
    const [books, totalBooks] = await Promise.all([
      Book.find(filter)
        .populate('seller', 'name city')
        .sort(sort)
        .skip(skip)
        .limit(parseInt(limit))
        .lean(),
      Book.countDocuments(filter)
    ]);

    // Add saved status if user is authenticated
    if (req.user) {
      const user = await User.findById(req.user._id).select('savedBooks');
      books.forEach(book => {
        book.isSaved = user.savedBooks.includes(book._id);
      });
    }

    res.json({
      books,
      pagination: {
        currentPage: parseInt(page),
        totalPages: Math.ceil(totalBooks / parseInt(limit)),
        totalBooks,
        hasNext: skip + parseInt(limit) < totalBooks,
        hasPrev: parseInt(page) > 1
      }
    });
  } catch (error) {
    console.error('Get books error:', error);
    res.status(500).json({ message: 'Server error while fetching books' });
  }
});

// @route   GET /api/books/:id
// @desc    Get single book by ID
// @access  Public
router.get('/:id', optionalAuth, async (req, res) => {
  try {
    const { id } = req.params;
    
    // Validate ObjectId format
    if (!id || id === 'undefined' || !id.match(/^[0-9a-fA-F]{24}$/)) {
      return res.status(400).json({ message: 'Invalid book ID format' });
    }
    
    const book = await Book.findById(id)
      .populate('seller', 'name city phone createdAt')
      .lean();

    if (!book) {
      return res.status(404).json({ message: 'Book not found' });
    }

    // Increment views (don't await to avoid slowing response)
    Book.findByIdAndUpdate(req.params.id, { $inc: { views: 1 } }).exec();

    // Add saved status if user is authenticated
    if (req.user) {
      const user = await User.findById(req.user._id).select('savedBooks');
      book.isSaved = user.savedBooks.includes(book._id);
      book.isOwner = book.seller._id.toString() === req.user._id.toString();
    }

    res.json({ book });
  } catch (error) {
    console.error('Get book error:', error);
    if (error.name === 'CastError') {
      return res.status(404).json({ message: 'Book not found' });
    }
    res.status(500).json({ message: 'Server error while fetching book' });
  }
});

// @route   POST /api/books
// @desc    Create a new book listing
// @access  Private
router.post('/', auth, upload.array('images', 5), handleMulterError, [
  body('title').trim().isLength({ min: 1, max: 200 }).withMessage('Title is required and must be less than 200 characters'),
  body('author').trim().isLength({ min: 1, max: 100 }).withMessage('Author is required and must be less than 100 characters'),
  body('genre').isIn(['Fiction', 'Non-Fiction', 'Mystery', 'Romance', 'Sci-Fi', 'Fantasy', 'Biography', 'History', 'Business', 'Self-Help', 'Academic', 'Children', 'Young Adult', 'Poetry', 'Drama', 'Other']).withMessage('Invalid genre'),
  body('condition').isIn(['New', 'Like New', 'Good', 'Fair', 'Poor']).withMessage('Invalid condition'),
  body('price').isFloat({ min: 1, max: 50000 }).withMessage('Price must be between ₹1 and ₹50,000'),
  body('description').optional().trim().isLength({ max: 1000 }).withMessage('Description cannot exceed 1000 characters'),
  body('city').trim().isLength({ min: 2, max: 50 }).withMessage('City is required'),
  body('pincode').matches(/^[1-9][0-9]{5}$/).withMessage('Please enter a valid 6-digit pincode')
], async (req, res) => {
  try {
    console.log('📥 Received book creation request from user:', req.user._id);
    console.log('📋 Request body:', req.body);
    console.log('🖼️ Uploaded files:', req.files?.length || 0);

    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      console.log('❌ Validation errors:', errors.array());
      return res.status(400).json({
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    if (!req.files || req.files.length === 0) {
      console.log('❌ No images uploaded');
      return res.status(400).json({ message: 'At least one image is required' });
    }

    const {
      title,
      author,
      genre,
      condition,
      price,
      description,
      city,
      pincode,
      isbn,
      language,
      publisher,
      publicationYear
    } = req.body;

    console.log('📖 Creating book with data:', { title, author, genre, condition, price, city, pincode });

    // Create image paths
    const images = req.files.map(file => `/uploads/${file.filename}`);
    console.log('🖼️ Image paths:', images);

    const book = new Book({
      title,
      author,
      genre,
      condition,
      price: parseFloat(price),
      description,
      images,
      seller: req.user._id,
      city,
      pincode,
      isbn,
      language,
      publisher,
      publicationYear: publicationYear ? parseInt(publicationYear) : undefined
    });

    console.log('💾 Saving book to database...');
    await book.save();
    console.log('✅ Book saved successfully with ID:', book._id);
    
    await book.populate('seller', 'name city');
    console.log('👤 Book populated with seller data');

    res.status(201).json({
      message: 'Book listed successfully',
      book
    });
    
    console.log('📤 Response sent to frontend');
  } catch (error) {
    console.error('❌ Create book error:', error);
    res.status(500).json({ message: 'Server error while creating book listing' });
  }
});

// @route   PUT /api/books/:id
// @desc    Update book listing
// @access  Private (Owner only)
router.put('/:id', auth, [
  body('title').optional().trim().isLength({ min: 1, max: 200 }).withMessage('Title must be less than 200 characters'),
  body('author').optional().trim().isLength({ min: 1, max: 100 }).withMessage('Author must be less than 100 characters'),
  body('price').optional().isFloat({ min: 1, max: 50000 }).withMessage('Price must be between ₹1 and ₹50,000'),
  body('description').optional().trim().isLength({ max: 1000 }).withMessage('Description cannot exceed 1000 characters')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const book = await Book.findById(req.params.id);

    if (!book) {
      return res.status(404).json({ message: 'Book not found' });
    }

    // Check if user owns the book
    if (book.seller.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized to update this book' });
    }

    // Update allowed fields
    const allowedUpdates = ['title', 'author', 'genre', 'condition', 'price', 'description', 'city', 'pincode', 'isAvailable', 'isSold'];
    const updates = {};
    
    allowedUpdates.forEach(field => {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    });

    const updatedBook = await Book.findByIdAndUpdate(
      req.params.id,
      updates,
      { new: true, runValidators: true }
    ).populate('seller', 'name city');

    res.json({
      message: 'Book updated successfully',
      book: updatedBook
    });
  } catch (error) {
    console.error('Update book error:', error);
    res.status(500).json({ message: 'Server error while updating book' });
  }
});

// @route   DELETE /api/books/:id
// @desc    Delete book listing
// @access  Private (Owner only)
router.delete('/:id', auth, async (req, res) => {
  try {
    const book = await Book.findById(req.params.id);

    if (!book) {
      return res.status(404).json({ message: 'Book not found' });
    }

    // Check if user owns the book
    if (book.seller.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized to delete this book' });
    }

    await Book.findByIdAndDelete(req.params.id);

    res.json({ message: 'Book listing deleted successfully' });
  } catch (error) {
    console.error('Delete book error:', error);
    res.status(500).json({ message: 'Server error while deleting book' });
  }
});

// @route   POST /api/books/:id/save
// @desc    Save/unsave a book
// @access  Private
router.post('/:id/save', auth, async (req, res) => {
  try {
    const book = await Book.findById(req.params.id);
    if (!book) {
      return res.status(404).json({ message: 'Book not found' });
    }

    const user = await User.findById(req.user._id);
    const bookIndex = user.savedBooks.indexOf(req.params.id);

    if (bookIndex > -1) {
      // Unsave book
      user.savedBooks.splice(bookIndex, 1);
      book.savedBy.pull(req.user._id);
      await Promise.all([user.save(), book.save()]);
      
      res.json({ message: 'Book removed from saved list', isSaved: false });
    } else {
      // Save book
      user.savedBooks.push(req.params.id);
      book.savedBy.push(req.user._id);
      await Promise.all([user.save(), book.save()]);
      
      res.json({ message: 'Book saved successfully', isSaved: true });
    }
  } catch (error) {
    console.error('Save book error:', error);
    res.status(500).json({ message: 'Server error while saving book' });
  }
});

module.exports = router;
