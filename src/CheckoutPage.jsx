import React, { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import './CheckoutPage.css';

function CheckoutPage({ cart, total, onBack }) {
  const [formData, setFormData] = useState({
    name: '',
    address: '',
    email: '',
    phone: ''
  });

  const [isListening, setIsListening] = useState(false);
  const [currentField, setCurrentField] = useState('');
  const [mapLoaded, setMapLoaded] = useState(false);
  const mapRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markerRef = useRef(null);

  const recognition = useRef(null);

  useEffect(() => {
    if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      recognition.current = new SpeechRecognition();
      recognition.current.continuous = false;
      recognition.current.interimResults = false;
      recognition.current.lang = 'en-US';

      recognition.current.onresult = (event) => {
        const transcript = event.results[0][0].transcript;
        console.log('Voice input:', transcript);

        if (currentField) {
          setFormData(prev => ({
            ...prev,
            [currentField]: transcript
          }));

          if (currentField === 'address') {
            updateMapLocation(transcript);
          }
        }

        setIsListening(false);
        toast.success(`Captured: ${transcript}`);
      };

      recognition.current.onerror = (event) => {
        console.error('Speech recognition error:', event.error);
        setIsListening(false);
        toast.error('Voice recognition error. Please try again.');
      };

      recognition.current.onend = () => {
        setIsListening(false);
      };
    }

    loadGoogleMaps();

    return () => {
      if (recognition.current) {
        recognition.current.abort();
      }
    };
  }, [currentField]);

  const loadGoogleMaps = () => {
    setMapLoaded(false);
  };

  const initMap = () => {
    if (!mapRef.current) return;

    const defaultLocation = { lat: 40.7128, lng: -74.0060 };

    mapInstanceRef.current = new window.google.maps.Map(mapRef.current, {
      center: defaultLocation,
      zoom: 13,
      styles: [
        {
          featureType: "all",
          elementType: "geometry",
          stylers: [{ color: "#242f3e" }]
        },
        {
          featureType: "all",
          elementType: "labels.text.stroke",
          stylers: [{ color: "#242f3e" }]
        },
        {
          featureType: "all",
          elementType: "labels.text.fill",
          stylers: [{ color: "#746855" }]
        }
      ]
    });

    markerRef.current = new window.google.maps.Marker({
      position: defaultLocation,
      map: mapInstanceRef.current,
      title: 'Delivery Location',
      animation: window.google.maps.Animation.DROP
    });

    setMapLoaded(true);
  };

  const updateMapLocation = (address) => {
  };

  const startListening = (field) => {
    if (!recognition.current) {
      toast.error('Voice recognition not supported in your browser');
      return;
    }

    setCurrentField(field);
    setIsListening(true);
    recognition.current.start();

    toast(`🎤 Listening for your ${field}...`, {
      icon: '👂',
      style: {
        background: 'var(--bg-card)',
        color: 'var(--text-primary)',
        border: '1px solid var(--orange)'
      }
    });
  };

  const handleSubmit = () => {
    if (!formData.name || !formData.address || !formData.email) {
      toast.error('Please fill in all required fields using voice');
      return;
    }

    const orderNumber = Math.floor(Math.random() * 1000000);

    toast.success(
      <div>
        <h3>Order Confirmed! 🎉</h3>
        <p>Order #{orderNumber}</p>
        <p>Confirmation sent to {formData.email}</p>
        <p>Delivery to: {formData.address}</p>
        <p>Estimated time: 30-45 minutes</p>
      </div>,
      {
        duration: 8000,
        style: {
          background: 'var(--bg-card)',
          color: 'var(--text-primary)',
          border: '2px solid var(--green)',
          padding: '1.5rem'
        }
      }
    );


    setTimeout(() => {
      window.location.reload();
    }, 8000);
  };

  return (
    <div className="checkout-page">
      <motion.div
        className="checkout-container"
        initial={{ opacity: 0, y: 50 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
      >
        <div className="checkout-header">
          <button onClick={onBack} className="back-btn">← Back</button>
          <h1>Complete Your Order</h1>
          <p>Speak to fill in your delivery details</p>
        </div>

        <div className="checkout-content">
          <div className="form-section">
            <h2>Delivery Information</h2>
            <p className="instruction">Click on the microphone next to each field to dictate</p>

            <div className="form-group">
              <label>Your Name *</label>
              <div className="input-with-mic">
                <input
                  type="text"
                  value={formData.name}
                  placeholder="Say your full name"
                  readOnly
                />
                <button
                  className={`mic-btn ${isListening && currentField === 'name' ? 'listening' : ''}`}
                  onClick={() => startListening('name')}
                  disabled={isListening}
                >
                  🎤
                </button>
              </div>
            </div>

            <div className="form-group">
              <label>Delivery Address *</label>
              <div className="input-with-mic">
                <input
                  type="text"
                  value={formData.address}
                  placeholder="Say your complete address"
                  readOnly
                />
                <button
                  className={`mic-btn ${isListening && currentField === 'address' ? 'listening' : ''}`}
                  onClick={() => startListening('address')}
                  disabled={isListening}
                >
                  🎤
                </button>
              </div>
            </div>

            <div className="form-group">
              <label>Email Address *</label>
              <div className="input-with-mic">
                <input
                  type="email"
                  value={formData.email}
                  placeholder="Say your email address"
                  readOnly
                />
                <button
                  className={`mic-btn ${isListening && currentField === 'email' ? 'listening' : ''}`}
                  onClick={() => startListening('email')}
                  disabled={isListening}
                >
                  🎤
                </button>
              </div>
            </div>

            <div className="form-group">
              <label>Phone Number</label>
              <div className="input-with-mic">
                <input
                  type="tel"
                  value={formData.phone}
                  placeholder="Say your phone number (optional)"
                  readOnly
                />
                <button
                  className={`mic-btn ${isListening && currentField === 'phone' ? 'listening' : ''}`}
                  onClick={() => startListening('phone')}
                  disabled={isListening}
                >
                  🎤
                </button>
              </div>
            </div>

            <div className="order-summary">
              <h3>Order Summary</h3>
              <div className="summary-items">
                {cart.map(item => (
                  <div key={item.id} className="summary-item">
                    <span>{item.quantity}× {item.name}</span>
                    <span>${(item.price * item.quantity).toFixed(2)}</span>
                  </div>
                ))}
              </div>
              <div className="summary-total">
                <strong>Total to Pay:</strong>
                <strong>${total}</strong>
              </div>
            </div>

            <button
              className="place-order-btn"
              onClick={handleSubmit}
              disabled={!formData.name || !formData.address || !formData.email}
            >
              Place Order & Send Confirmation
            </button>
          </div>

          <div className="map-section">
            <h2>Delivery Information</h2>
            <div className="map-container">
              <div className="delivery-preview">
                <h3>🗺️ Delivery Details</h3>
                <div className="address-display">
                  {formData.address ? (
                    <>
                      <p className="address-text">📍 {formData.address}</p>
                      <p className="status">✅ Address confirmed</p>
                    </>
                  ) : (
                    <p className="no-address">📍 Please provide delivery address using voice</p>
                  )}
                </div>
              </div>
            </div>
            <div className="delivery-info">
              <p>📍 Delivery Address: {formData.address || 'Not set yet'}</p>
              <p>⏱️ Estimated time: 30-45 minutes</p>
              <p>🚚 Free delivery on orders over $20</p>
              <p>💳 Payment on delivery available</p>
            </div>
          </div>
        </div>

        {isListening && (
          <motion.div
            className="listening-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <div className="listening-modal">
              <div className="listening-animation">
                <div className="pulse"></div>
                <div className="pulse"></div>
                <div className="pulse"></div>
              </div>
              <h3>Listening for {currentField}...</h3>
              <p>Speak clearly now</p>
            </div>
          </motion.div>
        )}
      </motion.div>
    </div>
  );
}

export default CheckoutPage;