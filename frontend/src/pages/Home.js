import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from 'react-query';
import { Search, MapPin, BookOpen, Users, MessageCircle } from 'lucide-react';
import axios from 'axios';

const Home = () => {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');

  // Fetch recent books
  const { data: recentBooks, isLoading } = useQuery(
    'recentBooks',
    () => axios.get('/api/books?limit=8&sortBy=createdAt&sortOrder=desc').then(res => res.data),
    {
      staleTime: 5 * 60 * 1000, // 5 minutes
    }
  );

  const handleSearch = (e) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/search?q=${encodeURIComponent(searchQuery.trim())}`);
    }
  };

  const features = [
    {
      icon: <BookOpen className="w-8 h-8" />,
      title: "Vast Collection",
      description: "Discover thousands of books across all genres from fellow book lovers"
    },
    {
      icon: <Users className="w-8 h-8" />,
      title: "Direct Connection",
      description: "Connect directly with sellers without any middleman or commission"
    },
    {
      icon: <MessageCircle className="w-8 h-8" />,
      title: "Safe Messaging",
      description: "Built-in chat system keeps your contact details private and secure"
    },
    {
      icon: <MapPin className="w-8 h-8" />,
      title: "Local Discovery",
      description: "Find books in your city for easy pickup and faster delivery"
    }
  ];

  return (
    <div className="min-h-screen">
      {/* Hero Section */}
      <section className="py-20 bg-gradient-to-b from-gray-50 to-white">
        <div className="container text-center">
          <h1 className="text-4xl md:text-6xl font-bold text-gray-900 mb-6">
            Find Your Next Read
          </h1>
          <p className="text-xl text-gray-600 mb-8 max-w-2xl mx-auto">
            India's modern marketplace for used books. Buy and sell directly with fellow book lovers.
          </p>
          
          {/* Search Bar */}
          <form onSubmit={handleSearch} className="max-w-2xl mx-auto mb-8">
            <div className="relative">
              <input
                type="text"
                placeholder="Search for books, authors, or genres..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-12 pr-4 py-4 text-lg border-2 border-gray-200 rounded-xl focus:outline-none focus:border-black transition-colors"
              />
              <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-400 w-6 h-6" />
            </div>
          </form>

          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link to="/search" className="btn btn-primary btn-lg">
              Browse Books
            </Link>
            <Link to="/post-book" className="btn btn-outline btn-lg">
              Sell Your Books
            </Link>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-16">
        <div className="container">
          <h2 className="text-3xl font-bold text-center mb-12">Why Choose Bucher?</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
            {features.map((feature, index) => (
              <div key={index} className="text-center">
                <div className="inline-flex items-center justify-center w-16 h-16 bg-gray-100 rounded-full mb-4">
                  {feature.icon}
                </div>
                <h3 className="text-xl font-semibold mb-2">{feature.title}</h3>
                <p className="text-gray-600">{feature.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Recent Books Section */}
      <section className="py-16 bg-gray-50">
        <div className="container">
          <div className="flex items-center justify-between mb-8">
            <h2 className="text-3xl font-bold">Recently Added</h2>
            <Link to="/search" className="btn btn-secondary">
              View All
            </Link>
          </div>

          {isLoading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {[...Array(8)].map((_, index) => (
                <div key={index} className="card animate-pulse">
                  <div className="aspect-[3/4] bg-gray-200 rounded-t-xl"></div>
                  <div className="card-body">
                    <div className="h-4 bg-gray-200 rounded mb-2"></div>
                    <div className="h-3 bg-gray-200 rounded mb-2"></div>
                    <div className="h-3 bg-gray-200 rounded w-1/2"></div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {recentBooks?.books?.filter(book => book._id).map((book) => (
                <Link
                  key={book._id}
                  to={`/books/${book._id}`}
                  className="card hover:shadow-lg transition-all duration-200"
                >
                  <div className="aspect-[3/4] overflow-hidden rounded-t-xl">
                    <img
                      src={book.images[0] || '/placeholder-book.jpg'}
                      alt={book.title}
                      className="w-full h-full object-cover"
                      onError={(e) => {
                        e.target.src = '/placeholder-book.jpg';
                      }}
                    />
                  </div>
                  <div className="card-body">
                    <h3 className="font-semibold text-lg mb-1 line-clamp-2">{book.title}</h3>
                    <p className="text-gray-600 text-sm mb-2">by {book.author}</p>
                    <div className="flex items-center justify-between">
                      <span className="text-xl font-bold text-green-600">
                        ₹{book.price.toLocaleString('en-IN')}
                      </span>
                      <div className="flex items-center text-sm text-gray-500">
                        <MapPin className="w-3 h-3 mr-1" />
                        {book.city}
                      </div>
                    </div>
                    <div className="mt-2 flex items-center justify-between text-xs text-gray-500">
                      <span className="bg-gray-100 px-2 py-1 rounded">{book.condition}</span>
                      <span>{book.genre}</span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-16">
        <div className="container text-center">
          <h2 className="text-3xl font-bold mb-4">Ready to Start?</h2>
          <p className="text-xl text-gray-600 mb-8 max-w-2xl mx-auto">
            Join thousands of book lovers who are buying and selling books on Bucher
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link to="/register" className="btn btn-primary btn-lg">
              Sign Up Now
            </Link>
            <Link to="/search" className="btn btn-secondary btn-lg">
              Browse Books
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
};

export default Home;
