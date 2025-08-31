import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from 'react-query';
import { Link } from 'react-router-dom';
import { BookOpen, MessageCircle, Heart, Edit, Trash2, Eye, MapPin, Calendar, User } from 'lucide-react';
import axios from 'axios';
import toast from 'react-hot-toast';

const Dashboard = () => {
  const [activeTab, setActiveTab] = useState('listings');
  const queryClient = useQueryClient();

  // Fetch user's listings
  const { data: listings, isLoading: listingsLoading } = useQuery(
    'user-listings',
    async () => {
      const response = await axios.get('/api/users/dashboard');
      console.log('📊 Dashboard API response:', response.data);
      return response.data.myListings; // Fixed: backend returns myListings, not listings
    }
  );

  // Fetch user's messages
  const { data: messages, isLoading: messagesLoading } = useQuery(
    'user-messages',
    async () => {
      const response = await axios.get('/api/messages');
      return response.data;
    }
  );

  // Fetch user's wishlist
  const { data: wishlist, isLoading: wishlistLoading } = useQuery(
    'user-wishlist',
    async () => {
      const response = await axios.get('/api/users/wishlist');
      console.log('❤️ Wishlist API response:', response.data);
      return response.data.wishlist; // Fixed: backend returns wishlist array
    }
  );

  // Delete book mutation
  const deleteBookMutation = useMutation(
    (bookId) => axios.delete(`/api/books/${bookId}`),
    {
      onSuccess: () => {
        toast.success('Book deleted successfully');
        queryClient.invalidateQueries('user-listings');
      },
      onError: () => {
        toast.error('Failed to delete book');
      }
    }
  );

  // Remove from wishlist mutation
  const removeFromWishlistMutation = useMutation(
    (bookId) => axios.delete(`/api/users/wishlist/${bookId}`),
    {
      onSuccess: () => {
        toast.success('Removed from wishlist');
        queryClient.invalidateQueries('user-wishlist');
      },
      onError: () => {
        toast.error('Failed to remove from wishlist');
      }
    }
  );

  const handleDeleteBook = (bookId) => {
    if (window.confirm('Are you sure you want to delete this book?')) {
      deleteBookMutation.mutate(bookId);
    }
  };

  const handleRemoveFromWishlist = (bookId) => {
    removeFromWishlistMutation.mutate(bookId);
  };

  const tabs = [
    { id: 'listings', label: 'My Listings', icon: BookOpen },
    { id: 'messages', label: 'Messages', icon: MessageCircle },
    { id: 'wishlist', label: 'Saved Books', icon: Heart }
  ];

  const renderListings = () => (
    <div>
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold">My Listings</h2>
        <Link
          to="/post-book"
          className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
        >
          Post New Book
        </Link>
      </div>

      {listingsLoading ? (
        <div className="text-center py-12">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading your listings...</p>
        </div>
      ) : listings && listings.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6" style={{display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '1.5rem'}}>
          {listings.map((book) => (
            <div key={book._id} className="bg-white rounded-lg shadow-md overflow-hidden">
              <div className="relative">
                <img
                  src={book.images?.[0] ? `/uploads/${book.images[0]}` : '/api/placeholder/300/200'}
                  alt={book.title}
                  className="w-full h-48 object-cover"
                />
                <div className="absolute top-2 right-2 flex gap-2">
                  <Link
                    to={`/books/${book._id}`}
                    className="p-2 bg-white rounded-full shadow-md hover:bg-gray-50 transition-colors"
                  >
                    <Eye className="w-4 h-4 text-gray-600" />
                  </Link>
                  <button
                    onClick={() => alert('Edit functionality coming soon!')}
                    className="p-2 bg-white rounded-full shadow-md hover:bg-gray-50 transition-colors"
                  >
                    <Edit className="w-4 h-4 text-blue-600" />
                  </button>
                  <button
                    onClick={() => handleDeleteBook(book._id)}
                    className="p-2 bg-white rounded-full shadow-md hover:bg-gray-50 transition-colors"
                  >
                    <Trash2 className="w-4 h-4 text-red-600" />
                  </button>
                </div>
              </div>
              
              <div className="p-4">
                <h3 className="font-semibold text-lg mb-1 line-clamp-2">{book.title}</h3>
                <p className="text-gray-600 text-sm mb-2">by {book.author}</p>
                
                <div className="flex items-center gap-2 text-sm text-gray-500 mb-2">
                  <MapPin className="w-4 h-4" />
                  <span>{book.location?.city}</span>
                </div>
                
                <div className="flex items-center gap-2 text-sm text-gray-500 mb-3">
                  <Calendar className="w-4 h-4" />
                  <span>Posted {new Date(book.createdAt).toLocaleDateString()}</span>
                </div>
                
                <div className="flex justify-between items-center">
                  <span className="text-2xl font-bold text-green-600">₹{book.price}</span>
                  <span className={`px-2 py-1 text-xs rounded-full ${
                    book.status === 'available' 
                      ? 'bg-green-100 text-green-800' 
                      : 'bg-gray-100 text-gray-800'
                  }`}>
                    {book.status}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="text-center py-12">
          <BookOpen className="w-16 h-16 text-gray-400 mx-auto mb-4" />
          <h3 className="text-xl font-semibold text-gray-600 mb-2">No books listed yet</h3>
          <p className="text-gray-500 mb-4">Start selling your books to the community</p>
          <Link
            to="/post-book"
            className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            Post Your First Book
          </Link>
        </div>
      )}
    </div>
  );

  const renderMessages = () => (
    <div>
      <h2 className="text-2xl font-bold mb-6">Messages</h2>

      {messagesLoading ? (
        <div className="text-center py-12">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading messages...</p>
        </div>
      ) : messages && messages.length > 0 ? (
        <div className="space-y-4">
          {messages.map((conversation) => (
            <div key={conversation._id} className="bg-white rounded-lg shadow-md p-6 hover:shadow-lg transition-shadow">
              <div className="flex items-start gap-4">
                <img
                  src={conversation.book?.images?.[0] ? `/uploads/${conversation.book.images[0]}` : '/api/placeholder/80/80'}
                  alt={conversation.book?.title}
                  className="w-16 h-16 object-cover rounded-lg"
                />
                
                <div className="flex-1">
                  <div className="flex justify-between items-start mb-2">
                    <div>
                      <h3 className="font-semibold text-lg">{conversation.book?.title}</h3>
                      <div className="flex items-center gap-2 text-sm text-gray-500">
                        <User className="w-4 h-4" />
                        <span>Conversation with {conversation.otherUser?.name}</span>
                      </div>
                    </div>
                    <span className="text-sm text-gray-500">
                      {new Date(conversation.lastMessage?.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                  
                  <p className="text-gray-600 mb-3">{conversation.lastMessage?.content}</p>
                  
                  <Link
                    to={`/books/${conversation.book?._id}?openChat=true`}
                    className="text-blue-600 hover:text-blue-700 font-medium"
                  >
                    Continue Conversation →
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="text-center py-12">
          <MessageCircle className="w-16 h-16 text-gray-400 mx-auto mb-4" />
          <h3 className="text-xl font-semibold text-gray-600 mb-2">No messages yet</h3>
          <p className="text-gray-500">Start conversations with buyers and sellers</p>
        </div>
      )}
    </div>
  );

  const renderWishlist = () => (
    <div>
      <h2 className="text-2xl font-bold mb-6">Saved Books</h2>

      {wishlistLoading ? (
        <div className="text-center py-12">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading saved books...</p>
        </div>
      ) : wishlist && wishlist.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6" style={{display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '1.5rem'}}>
          {wishlist.map((book) => (
            <div key={book._id} className="bg-white rounded-lg shadow-md overflow-hidden hover:shadow-lg transition-shadow">
              <div className="relative">
                <img
                  src={book.images?.[0] ? `/uploads/${book.images[0]}` : '/api/placeholder/300/200'}
                  alt={book.title}
                  className="w-full h-48 object-cover"
                />
                <button
                  onClick={() => handleRemoveFromWishlist(book._id)}
                  className="absolute top-2 right-2 p-2 bg-white rounded-full shadow-md hover:bg-gray-50 transition-colors"
                >
                  <Heart className="w-5 h-5 text-red-500 fill-current" />
                </button>
              </div>
              
              <div className="p-4">
                <h3 className="font-semibold text-lg mb-1 line-clamp-2">{book.title}</h3>
                <p className="text-gray-600 text-sm mb-2">by {book.author}</p>
                
                <div className="flex items-center gap-2 text-sm text-gray-500 mb-2">
                  <MapPin className="w-4 h-4" />
                  <span>{book.location?.city}</span>
                </div>
                
                <div className="flex items-center gap-2 text-sm text-gray-500 mb-3">
                  <BookOpen className="w-4 h-4" />
                  <span>{book.genre}</span>
                  <span>•</span>
                  <span>{book.condition}</span>
                </div>
                
                <div className="flex justify-between items-center">
                  <span className="text-2xl font-bold text-green-600">₹{book.price}</span>
                  <Link
                    to={`/books/${book._id}`}
                    className="px-3 py-1 bg-blue-600 text-white text-sm rounded hover:bg-blue-700 transition-colors"
                  >
                    View Details
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="text-center py-12">
          <Heart className="w-16 h-16 text-gray-400 mx-auto mb-4" />
          <h3 className="text-xl font-semibold text-gray-600 mb-2">No saved books yet</h3>
          <p className="text-gray-500 mb-4">Save books you're interested in for later</p>
          <Link
            to="/search"
            className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            Browse Books
          </Link>
        </div>
      )}
    </div>
  );

  return (
    <div className="container py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold mb-6">Dashboard</h1>
        
        {/* Tab Navigation */}
        <div className="border-b border-gray-200">
          <nav className="-mb-px flex space-x-8">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-2 py-2 px-1 border-b-2 font-medium text-sm ${
                    activeTab === tab.id
                      ? 'border-blue-500 text-blue-600'
                      : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  {tab.label}
                </button>
              );
            })}
          </nav>
        </div>
      </div>

      {/* Tab Content */}
      <div className="mt-8">
        {activeTab === 'listings' && renderListings()}
        {activeTab === 'messages' && renderMessages()}
        {activeTab === 'wishlist' && renderWishlist()}
      </div>
    </div>
  );
};

export default Dashboard;
