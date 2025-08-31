# Bucher - Online Book Marketplace

A sleek, modern C2C online marketplace for used books in India built with the MERN stack.

## Features

- **Secure Authentication**: JWT-based user registration and login
- **User Dashboard**: Manage listings, messages, and saved books
- **Book Listings**: Easy 3-step book posting with image uploads
- **Smart Search**: Search by title/author with filters (city, genre, price)
- **Messaging System**: Real-time chat between buyers and sellers
- **Wishlist**: Save books for later
- **Mobile Responsive**: Clean, minimalist design

## Tech Stack

- **Frontend**: React.js, React Router
- **Backend**: Node.js, Express.js
- **Database**: MongoDB with Mongoose
- **Authentication**: JWT, bcrypt
- **File Upload**: Multer
- **Styling**: CSS3 with modern design principles

## Project Structure

```
bucher/
├── backend/          # Node.js/Express API
├── frontend/         # React.js application
├── uploads/          # Image storage
└── README.md
```

## Getting Started

### Prerequisites
- Node.js (v14+)
- MongoDB
- npm or yarn

### Installation

1. Clone the repository
2. Install backend dependencies:
   ```bash
   cd backend
   npm install
   ```
3. Install frontend dependencies:
   ```bash
   cd frontend
   npm install
   ```
4. Set up environment variables (see .env.example)
5. Start MongoDB service
6. Run the application:
   ```bash
   # Backend (port 5000)
   cd backend && npm run dev
   
   # Frontend (port 3000)
   cd frontend && npm start
   ```

## API Endpoints

### Authentication
- `POST /api/auth/register` - User registration
- `POST /api/auth/login` - User login

### Books
- `GET /api/books` - Get all books with filters
- `POST /api/books` - Create new book listing
- `GET /api/books/:id` - Get book details
- `PUT /api/books/:id` - Update book listing
- `DELETE /api/books/:id` - Delete book listing

### Users
- `GET /api/users/profile` - Get user profile
- `PUT /api/users/profile` - Update user profile
- `GET /api/users/dashboard` - Get user dashboard data

### Messages
- `GET /api/messages/:bookId` - Get messages for a book
- `POST /api/messages` - Send message

## Contributing

1. Fork the repository
2. Create a feature branch
3. Commit your changes
4. Push to the branch
5. Create a Pull Request

## License

MIT License
