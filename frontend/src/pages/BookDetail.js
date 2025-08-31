import React, { useState, useEffect } from 'react';
import { useParams, useLocation, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from 'react-query';
import { MapPin, BookOpen, Calendar, User, MessageCircle, Heart, Share2, ChevronLeft, ChevronRight, X, Send } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import axios from 'axios';
import toast from 'react-hot-toast';

const BookDetail = () => {
  const { id } = useParams();
  const location = useLocation();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [showChatModal, setShowChatModal] = useState(false);
  const [newMessage, setNewMessage] = useState('');
  const [isSendingMessage, setIsSendingMessage] = useState(false);

  // Check if chat should be opened from URL params
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.get('openChat') === 'true') {
      setShowChatModal(true);
    }
  }, [location.search]);

  // Fetch book details
  const { data: book, isLoading, error } = useQuery(
    ['book', id],
    async () => {
      const response = await axios.get(`/api/books/${id}`);
      return response.data;
    }
  );

  // Fetch messages for this book
  const { data: messages, refetch: refetchMessages } = useQuery(
    ['messages', id],
    async () => {
      const response = await axios.get(`/api/messages/${id}`);
      return response.data;
    },
    {
      enabled: showChatModal && !!user
    }
  );

  // Add to wishlist mutation
  const addToWishlistMutation = useMutation(
    () => axios.post(`/api/users/wishlist/${id}`),
    {
      onSuccess: () => {
        toast.success('Added to wishlist!');
        queryClient.invalidateQueries(['book', id]);
      },
      onError: () => {
        toast.error('Failed to add to wishlist');
      }
    }
  );

  // Send message mutation
  const sendMessageMutation = useMutation(
    (content) => axios.post('/api/messages', {
      bookId: id,
      receiverId: book.seller._id,
      content
    }),
    {
      onSuccess: () => {
        setNewMessage('');
        refetchMessages();
        toast.success('Message sent!');
      },
      onError: () => {
        toast.error('Failed to send message');
      }
    }
  );

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!newMessage.trim()) return;
    
    setIsSendingMessage(true);
    try {
      await sendMessageMutation.mutateAsync(newMessage.trim());
    } finally {
      setIsSendingMessage(false);
    }
  };

  const handleAddToWishlist = () => {
    if (!user) {
      toast.error('Please login to add to wishlist');
      return;
    }
    addToWishlistMutation.mutate();
  };

  const handleContactSeller = () => {
    if (!user) {
      toast.error('Please login to contact seller');
      return;
    }
    if (user._id === book.seller._id) {
      toast.error('You cannot message yourself');
      return;
    }
    setShowChatModal(true);
  };

  const nextImage = () => {
    if (book?.book?.images?.length > 1) {
      setCurrentImageIndex((prev) => 
        prev === book.book.images.length - 1 ? 0 : prev + 1
      );
    }
  };

  const prevImage = () => {
    if (book?.book?.images?.length > 1) {
      setCurrentImageIndex((prev) => 
        prev === 0 ? book.book.images.length - 1 : prev - 1
      );
    }
  };

  const shareBook = () => {
    if (navigator.share) {
      navigator.share({
        title: book.title,
        text: `Check out this book: ${book.title} by ${book.author}`,
        url: window.location.href
      });
    } else {
      navigator.clipboard.writeText(window.location.href);
      toast.success('Link copied to clipboard!');
    }
  };

  if (isLoading) {
    return (
      <div className="container py-8">
        <div className="text-center py-12">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading book details...</p>
        </div>
      </div>
    );
  }

  if (error || !book || !book.book || !book.book.seller) {
    return (
      <div className="container py-8">
        <div className="text-center py-12">
          <h2 className="text-2xl font-bold text-red-600 mb-4">Book Not Found</h2>
          <p className="text-gray-600 mb-4">The book you're looking for doesn't exist or has been removed.</p>
          <Link to="/search" className="text-blue-600 hover:text-blue-700">
            ← Back to Search
          </Link>
        </div>
      </div>
    );
  }

  // Extract book data from response
  const bookData = book.book;

  return (
    <div className="container py-8">
      <div className="mb-6">
        <Link to="/search" className="text-blue-600 hover:text-blue-700 flex items-center gap-2">
          <ChevronLeft className="w-4 h-4" />
          Back to Search
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Image Gallery */}
        <div className="space-y-4">
          <div className="relative">
            <img
              src={bookData.images?.[currentImageIndex] ? `/uploads/${bookData.images[currentImageIndex]}` : '/api/placeholder/500/600'}
              alt={bookData.title}
              className="w-full h-96 object-cover rounded-lg"
            />
            
            {bookData.images?.length > 1 && (
              <>
                <button
                  onClick={prevImage}
                  className="absolute left-2 top-1/2 transform -translate-y-1/2 p-2 bg-white rounded-full shadow-md hover:bg-gray-50 transition-colors"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button
                  onClick={nextImage}
                  className="absolute right-2 top-1/2 transform -translate-y-1/2 p-2 bg-white rounded-full shadow-md hover:bg-gray-50 transition-colors"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
                
                <div className="absolute bottom-4 left-1/2 transform -translate-x-1/2 flex gap-2">
                  {book.images.map((_, index) => (
                    <button
                      key={index}
                      onClick={() => setCurrentImageIndex(index)}
                      className={`w-2 h-2 rounded-full ${
                        index === currentImageIndex ? 'bg-white' : 'bg-white/50'
                      }`}
                    />
                  ))}
                </div>
              </>
            )}
          </div>
          
          {bookData.images?.length > 1 && (
            <div className="flex gap-2 overflow-x-auto">
              {bookData.images.map((image, index) => (
                <button
                  key={index}
                  onClick={() => setCurrentImageIndex(index)}
                  className={`flex-shrink-0 w-16 h-16 rounded border-2 overflow-hidden ${
                    index === currentImageIndex ? 'border-blue-500' : 'border-gray-200'
                  }`}
                >
                  <img
                    src={`/uploads/${image}`}
                    alt={`${bookData.title} ${index + 1}`}
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Book Details */}
        <div className="space-y-6">
          <div>
            <h1 className="text-3xl font-bold mb-2">{bookData.title}</h1>
            <p className="text-xl text-gray-600 mb-4">by {bookData.author}</p>
            
            <div className="flex flex-wrap gap-4 text-sm text-gray-500 mb-4">
              <div className="flex items-center gap-1">
                <BookOpen className="w-4 h-4" />
                <span>{bookData.genre}</span>
              </div>
              <div className="flex items-center gap-1">
                <MapPin className="w-4 h-4" />
                <span>{bookData.city}</span>
              </div>
              <div className="flex items-center gap-1">
                <Calendar className="w-4 h-4" />
                <span>Posted {new Date(bookData.createdAt).toLocaleDateString()}</span>
              </div>
            </div>

            <div className="flex items-center gap-2 mb-6">
              <span className={`px-3 py-1 rounded-full text-sm font-medium ${
                bookData.condition === 'New' ? 'bg-green-100 text-green-800' :
                bookData.condition === 'Like New' ? 'bg-blue-100 text-blue-800' :
                bookData.condition === 'Good' ? 'bg-yellow-100 text-yellow-800' :
                bookData.condition === 'Fair' ? 'bg-orange-100 text-orange-800' :
                'bg-red-100 text-red-800'
              }`}>
                {bookData.condition}
              </span>
              {bookData.isbn && (
                <span className="text-sm text-gray-500">ISBN: {bookData.isbn}</span>
              )}
            </div>
          </div>

          {/* Price and Actions */}
          <div className="bg-gray-50 p-6 rounded-lg">
            <div className="flex items-center justify-between mb-4">
              <div>
                <span className="text-3xl font-bold text-green-600">₹{bookData.price}</span>
                {bookData.originalPrice && (
                  <span className="text-lg text-gray-500 line-through ml-2">₹{bookData.originalPrice}</span>
                )}
              </div>
              <button
                onClick={shareBook}
                className="p-2 text-gray-600 hover:text-blue-600 transition-colors"
              >
                <Share2 className="w-5 h-5" />
              </button>
            </div>
            
            <div className="space-y-3">
              <button
                onClick={handleContactSeller}
                className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
              >
                <MessageCircle className="w-5 h-5" />
                Contact Seller
              </button>
              
              <button
                onClick={handleAddToWishlist}
                className="w-full flex items-center justify-center gap-2 px-6 py-3 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
              >
                <Heart className="w-5 h-5" />
                Add to Wishlist
              </button>
            </div>
          </div>

          {/* Seller Information */}
          <div className="border border-gray-200 rounded-lg p-4">
            <h3 className="font-semibold mb-3">Seller Information</h3>
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 bg-blue-600 rounded-full flex items-center justify-center">
                <User className="w-5 h-5 text-white" />
              </div>
              <div>
                <p className="font-medium">{bookData.seller?.name}</p>
                <p className="text-sm text-gray-500">Member since {new Date(bookData.seller?.createdAt).getFullYear()}</p>
              </div>
            </div>
            
            <div className="flex items-center gap-2 text-sm text-gray-500">
              <MapPin className="w-4 h-4" />
              <span>{bookData.city}</span>
            </div>
          </div>

          {/* Description */}
          {bookData.description && (
            <div>
              <h3 className="font-semibold mb-3">Description</h3>
              <p className="text-gray-700 whitespace-pre-wrap">{bookData.description}</p>
            </div>
          )}
        </div>
      </div>

      {/* Chat Modal */}
      {showChatModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg w-full max-w-md h-96 flex flex-col">
            <div className="flex items-center justify-between p-4 border-b">
              <h3 className="font-semibold">Chat with {bookData.seller?.name}</h3>
              <button
                onClick={() => setShowChatModal(false)}
                className="p-1 text-gray-500 hover:text-gray-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {messages && messages.length > 0 ? (
                messages.map((message) => (
                  <div
                    key={message._id}
                    className={`flex ${message.sender._id === user._id ? 'justify-end' : 'justify-start'}`}
                  >
                    <div className={`max-w-xs px-3 py-2 rounded-lg ${
                      message.sender._id === user._id
                        ? 'bg-blue-600 text-white'
                        : 'bg-gray-200 text-gray-800'
                    }`}>
                      <p className="text-sm">{message.content}</p>
                      <p className="text-xs opacity-75 mt-1">
                        {new Date(message.createdAt).toLocaleTimeString()}
                      </p>
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-center text-gray-500 py-8">
                  <MessageCircle className="w-12 h-12 mx-auto mb-2 opacity-50" />
                  <p>No messages yet. Start the conversation!</p>
                </div>
              )}
            </div>
            
            <form onSubmit={handleSendMessage} className="p-4 border-t">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  placeholder="Type your message..."
                  className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
                <button
                  type="submit"
                  disabled={!newMessage.trim() || isSendingMessage}
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50"
                >
                  <Send className="w-4 h-4" />
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default BookDetail;
