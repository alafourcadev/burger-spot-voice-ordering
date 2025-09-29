import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import toast, { Toaster } from 'react-hot-toast';
import realtimeService from './services/realtimeWebSocket';
import { menuItems } from './menuData';
import CheckoutPage from './CheckoutPage';
import './App.css';

const BackgroundPattern = () => (
  <>
    <div className="background-pattern" />
    <div className="pattern-elements">
      <span className="pattern-element">🍔</span>
      <span className="pattern-element">🍟</span>
      <span className="pattern-element">🥤</span>
      <span className="pattern-element">🍕</span>
      <span className="pattern-element">🌮</span>
      <span className="pattern-element">🥗</span>
    </div>
  </>
);

const FloatingElements = () => (
  <div className="floating-elements">
    <span className="floating-element">🍔</span>
    <span className="floating-element">🍟</span>
    <span className="floating-element">🥤</span>
    <span className="floating-element">🧀</span>
    <span className="floating-element">🥬</span>
    <span className="floating-element">🍅</span>
    <span className="floating-element">🥓</span>
  </div>
);

function App() {
  const [cart, setCart] = useState([]);
  const [isConnected, setIsConnected] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [response, setResponse] = useState("");
  const [assistantTranscript, setAssistantTranscript] = useState("");
  const [showCheckout, setShowCheckout] = useState(false);
  const [showCheckoutPage, setShowCheckoutPage] = useState(false);
  const [showVoiceStatus, setShowVoiceStatus] = useState(false);
  const [orderDetails, setOrderDetails] = useState({
    name: '',
    phone: '',
    address: '',
    paymentMethod: 'card'
  });

  const isInitialized = useRef(false);

  const initializeRealtimeAPI = useCallback(async () => {
    if (isInitialized.current) return;

    try {
      const apiKey = import.meta.env.VITE_OPENAI_API_KEY;

      if (!apiKey) {
        toast.error('Please add your OpenAI API key to .env file', {
          style: {
            background: 'var(--bg-card)',
            color: 'var(--text-primary)',
            border: '1px solid var(--border)'
          }
        });
        return;
      }

      await realtimeService.initialize(apiKey, menuItems);
      isInitialized.current = true;
      setIsConnected(true);
      toast.success('🎤 Voice Assistant Connected', {
        style: {
          background: 'var(--bg-card)',
          color: 'var(--text-primary)',
          border: '1px solid var(--green)'
        }
      });

      realtimeService.on('user.transcript', (text) => {
        setTranscript(text);
      });

      realtimeService.on('assistant.message', (text) => {
        setResponse(text);
      });

      realtimeService.on('assistant.transcript.done', (text) => {
        setAssistantTranscript(text);
        processAssistantResponse(text);
      });


      realtimeService.on('checkout.ready', () => {
        if (cart.length > 0) {
          setShowCheckoutPage(true);
          toast.success('Proceeding to checkout...', {
            icon: '🛒',
            style: {
              background: 'var(--bg-card)',
              color: 'var(--text-primary)',
              border: '1px solid var(--green)'
            }
          });
        } else {
          toast.error('Your cart is empty. Please add items first.');
        }
      });

      realtimeService.on('error', (error) => {
        toast.error('Voice assistant error', {
          style: {
            background: 'var(--bg-card)',
            color: 'var(--text-primary)',
            border: '1px solid var(--border)'
          }
        });
      });

    } catch (error) {
      toast.error('Failed to connect to voice assistant');
    }
  }, [cart]);

  const processAssistantResponse = (text) => {
  };

  const toggleListening = async () => {
    if (!isConnected) {
      await initializeRealtimeAPI();
      setShowVoiceStatus(true);
      return;
    }

    if (isListening) {
      realtimeService.stopListening();
      setIsListening(false);
      toast('🛑 Stopped listening', {
        style: {
          background: 'var(--bg-card)',
          color: 'var(--text-primary)',
          border: '1px solid var(--border)'
        }
      });
    } else {
      const started = realtimeService.startListening();
      if (started) {
        setIsListening(true);
        setShowVoiceStatus(true);
        toast('🎤 Listening... Speak your order!', {
          style: {
            background: 'var(--bg-card)',
            color: 'var(--text-primary)',
            border: '1px solid var(--orange)'
          }
        });
      } else {
        toast.error('Failed to start listening');
      }
    }
  };

  const addToCart = (item) => {
    setCart(prevCart => {
      const existingItem = prevCart.find(cartItem => cartItem.id === item.id);
      if (existingItem) {
        return prevCart.map(cartItem =>
          cartItem.id === item.id
            ? { ...cartItem, quantity: cartItem.quantity + 1 }
            : cartItem
        );
      }
      return [...prevCart, { ...item, quantity: 1 }];
    });

    toast.success(`Added ${item.name} to cart!`, {
      icon: '🛒',
      style: {
        background: 'var(--bg-card)',
        color: 'var(--text-primary)',
        border: '1px solid var(--orange)'
      }
    });
  };

  const updateQuantity = (itemId, delta) => {
    setCart(prevCart => prevCart.map(item => {
      if (item.id === itemId) {
        const newQuantity = item.quantity + delta;
        if (newQuantity <= 0) return null;
        return { ...item, quantity: newQuantity };
      }
      return item;
    }).filter(Boolean));
  };

  const removeFromCart = (itemId) => {
    setCart(prevCart => prevCart.filter(item => item.id !== itemId));
    toast('Item removed', {
      icon: '🗑️',
      style: {
        background: 'var(--bg-card)',
        color: 'var(--text-primary)',
        border: '1px solid var(--border)'
      }
    });
  };

  const calculateTotal = () => {
    return cart.reduce((total, item) => total + (item.price * item.quantity), 0).toFixed(2);
  };

  const handleCheckout = () => {
    if (cart.length === 0) {
      toast.error('Your cart is empty');
      return;
    }
    setShowCheckoutPage(true);
  };

  const completeOrder = () => {
    const orderNumber = Math.floor(Math.random() * 100000);
    toast.success(`Order #${orderNumber} placed successfully! 🎉`, {
      duration: 5000,
      style: {
        background: 'var(--bg-card)',
        color: 'var(--text-primary)',
        border: '1px solid var(--green)'
      }
    });
    setCart([]);
    setShowCheckout(false);
    setOrderDetails({ name: '', phone: '', address: '', paymentMethod: 'card' });
  };

  useEffect(() => {
    const handleOrderItem = ({ quantity, itemName }) => {

      const item = menuItems.find(i => {
        const itemLower = i.name.toLowerCase();
        const searchLower = itemName.toLowerCase();
        return itemLower === searchLower ||
               itemLower.includes(searchLower) ||
               searchLower.includes(itemLower);
      });

      if (item) {

        setCart(prevCart => {
          const newCart = [...prevCart];
          const existingItem = newCart.find(cartItem => cartItem.id === item.id);

          if (existingItem) {
            existingItem.quantity += quantity;
          } else {
            newCart.push({ ...item, quantity });
          }

          return newCart;
        });

        toast.success(`Added ${quantity} × ${item.name}`, {
          icon: '🛒',
          style: {
            background: 'var(--bg-card)',
            color: 'var(--text-primary)',
            border: '1px solid var(--orange)'
          }
        });
      }
    };

    realtimeService.on('order.item', handleOrderItem);
    return () => {
      realtimeService.off('order.item', handleOrderItem);
      if (isInitialized.current) {
        realtimeService.disconnect();
        isInitialized.current = false;
      }
    };
  }, []);

  const featuredItem = menuItems.find(item => item.featured);
  const regularItems = menuItems.filter(item => !item.featured);

  // Show checkout page if requested
  if (showCheckoutPage) {
    return (
      <CheckoutPage
        cart={cart}
        total={calculateTotal()}
        onBack={() => setShowCheckoutPage(false)}
      />
    );
  }

  return (
    <div className="app">
      <BackgroundPattern />
      <FloatingElements />

      <Toaster
        position="top-right"
        toastOptions={{
          style: {
            background: 'var(--bg-card)',
            color: 'var(--text-primary)',
            border: '1px solid var(--border)'
          }
        }}
      />

      <div className="container">
        {/* Header */}
        <motion.header
          className="header"
          initial={{ opacity: 0, y: -50 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: "easeOut" }}
        >
          <h1>Burger Spot</h1>
          <p>Premium Burgers • Voice Ordering • Fast Delivery</p>
        </motion.header>

        <div className="main-container">
          {/* Menu Section */}
          <div className="menu-section">
            <h2>Menu</h2>

            {/* Featured Product */}
            {featuredItem && (
              <motion.div
                className="featured-product"
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.6, delay: 0.2 }}
              >
                <span className="featured-badge">🌟 Featured</span>
                <div className="featured-product-image">
                  <img src={featuredItem.image} alt={featuredItem.name} />
                </div>
                <div className="featured-product-content">
                  <h3>{featuredItem.name}</h3>
                  <p className="item-description">{featuredItem.description}</p>
                  <div className="item-price">${featuredItem.price}</div>
                  {/* Removed Add to Cart button - voice only */}
                </div>
              </motion.div>
            )}

            {/* Menu Grid */}
            <div className="menu-grid">
              {regularItems.map((item, index) => (
                <motion.div
                  key={item.id}
                  className="menu-item"
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                >
                  <div className="menu-item-image">
                    <img src={item.image} alt={item.name} />
                  </div>
                  <div className="menu-item-content">
                    <h3>{item.name}</h3>
                    <p className="item-description">{item.description}</p>
                    <div className="item-price">${item.price}</div>
                    {/* Removed Add to Cart button - voice only */}
                  </div>
                </motion.div>
              ))}
            </div>
          </div>

          {/* Sidebar */}
          <div className="sidebar">
            {/* Voice Status Card (only show when active) */}
            <AnimatePresence>
              {showVoiceStatus && isConnected && (
                <motion.div
                  className="voice-status-card"
                  initial={{ opacity: 0, y: -20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -20 }}
                  transition={{ duration: 0.3 }}
                >
                  <div className="status-indicator">
                    <span className={`status-dot ${isConnected ? 'connected' : 'disconnected'}`}></span>
                    {isConnected ? 'Voice Assistant Active' : 'Disconnected'}
                  </div>

                  {transcript && (
                    <motion.div
                      className="transcript"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                    >
                      <strong>You:</strong> {transcript}
                    </motion.div>
                  )}

                  {response && (
                    <motion.div
                      className="response"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                    >
                      <strong>Assistant:</strong> {response}
                    </motion.div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>

            {/* Cart */}
            <motion.div
              className="cart"
              initial={{ opacity: 0, x: 50 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.6, delay: 0.3 }}
            >
              <h2>🛒 Your Order</h2>

              {cart.length === 0 ? (
                <div className="empty-cart">
                  <p>Your cart is empty</p>
                  <small>Add items or use voice ordering</small>
                </div>
              ) : (
                <AnimatePresence>
                  {cart.map(item => (
                    <motion.div
                      key={item.id}
                      className="cart-item"
                      layout
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 20 }}
                      transition={{ duration: 0.3 }}
                    >
                      <div className="cart-item-info">
                        <h4>{item.name}</h4>
                        <p className="cart-item-price">
                          ${(item.price * item.quantity).toFixed(2)}
                        </p>
                      </div>
                      <div className="cart-item-controls">
                        <button onClick={() => updateQuantity(item.id, -1)}>-</button>
                        <span>{item.quantity}</span>
                        <button onClick={() => updateQuantity(item.id, 1)}>+</button>
                        <button
                          className="remove-btn"
                          onClick={() => removeFromCart(item.id)}
                        >
                          ×
                        </button>
                      </div>
                    </motion.div>
                  ))}
                </AnimatePresence>
              )}

              <div className="cart-footer">
                <div className="cart-total">
                  <span>Total:</span>
                  <span className="total-amount">${calculateTotal()}</span>
                </div>
                <button
                  className="checkout-btn"
                  onClick={handleCheckout}
                  disabled={cart.length === 0}
                >
                  Checkout
                </button>
              </div>
            </motion.div>
          </div>
        </div>
      </div>

      {/* Floating Voice Button */}
      <motion.div
        className="voice-control-float"
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        transition={{
          type: "spring",
          stiffness: 260,
          damping: 20,
          delay: 1
        }}
      >
        <motion.button
          className={`voice-float-btn ${isListening ? 'listening' : ''}`}
          onClick={toggleListening}
          whileHover={{ scale: 1.1 }}
          whileTap={{ scale: 0.9 }}
          title={!isConnected ? 'Connect Voice Assistant' : isListening ? 'Stop Listening' : 'Start Voice Ordering'}
        >
          {!isConnected ? '🔗' : isListening ? '🎤' : '🎙️'}
        </motion.button>
      </motion.div>

      {/* Checkout Modal */}
      <AnimatePresence>
        {showCheckout && (
          <motion.div
            className="modal-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowCheckout(false)}
          >
            <motion.div
              className="checkout-modal"
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.8, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
            >
              <h2>Complete Your Order</h2>

              <div className="order-summary">
                <h3>Order Summary</h3>
                {cart.map(item => (
                  <div key={item.id} className="summary-item">
                    <span>{item.quantity}× {item.name}</span>
                    <span>${(item.price * item.quantity).toFixed(2)}</span>
                  </div>
                ))}
                <div className="summary-total">
                  <strong>Total:</strong>
                  <strong>${calculateTotal()}</strong>
                </div>
              </div>

              <div className="checkout-form">
                <input
                  type="text"
                  placeholder="Your Name"
                  value={orderDetails.name}
                  onChange={(e) => setOrderDetails({...orderDetails, name: e.target.value})}
                />
                <input
                  type="tel"
                  placeholder="Phone Number"
                  value={orderDetails.phone}
                  onChange={(e) => setOrderDetails({...orderDetails, phone: e.target.value})}
                />
                <input
                  type="text"
                  placeholder="Delivery Address"
                  value={orderDetails.address}
                  onChange={(e) => setOrderDetails({...orderDetails, address: e.target.value})}
                />
                <select
                  value={orderDetails.paymentMethod}
                  onChange={(e) => setOrderDetails({...orderDetails, paymentMethod: e.target.value})}
                >
                  <option value="card">Credit Card</option>
                  <option value="cash">Cash on Delivery</option>
                  <option value="paypal">PayPal</option>
                </select>
              </div>

              <div className="modal-buttons">
                <button
                  className="cancel-btn"
                  onClick={() => setShowCheckout(false)}
                >
                  Cancel
                </button>
                <button
                  className="confirm-btn"
                  onClick={completeOrder}
                >
                  Place Order
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default App;