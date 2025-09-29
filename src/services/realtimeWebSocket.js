class RealtimeWebSocketService {
  constructor() {
    this.ws = null;
    this.isConnected = false;
    this.listeners = new Map();
    this.audioContext = null;
    this.mediaStream = null;
    this.audioQueue = [];
    this.isPlaying = false;
    this.sessionId = null;
  }

  async initialize(apiKey, menuItems) {
    try {
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const host = window.location.host;
      const wsUrl = `${protocol}//${host}/realtime`;

      this.ws = new WebSocket(wsUrl);

      this.ws.onopen = () => {
        this.isConnected = true;
        this.emit('connected');
        this.configureSession(menuItems);
      };

      this.ws.onmessage = (event) => {
        const message = JSON.parse(event.data);
        this.handleMessage(message);
      };

      this.ws.onerror = (error) => {
        this.emit('error', error);
      };

      this.ws.onclose = () => {
        this.isConnected = false;
        this.emit('disconnected');
      };

      await this.setupAudio();

      return true;
    } catch (error) {
      throw error;
    }
  }

  configureSession(menuItems) {
    const sessionConfig = {
      type: 'session.update',
      session: {
        modalities: ['text', 'audio'],
        instructions: `You are a helpful restaurant ordering assistant for Burger Spot.
        Help customers place their orders from our menu in a friendly and efficient manner.

        Available menu items with prices:
        ${menuItems.map(item => `- ${item.name}: $${item.price} - ${item.description}`).join('\n')}

        IMPORTANT RULES:
        1. When a customer mentions an item, ALWAYS confirm it clearly
        2. Be VERY SPECIFIC about which item you're adding
        3. ALWAYS mention the exact quantity
        4. Keep responses SHORT and clear
        5. Don't suggest additional items unless asked

        When confirming orders, use this EXACT format:
        "Adding [quantity] [exact item name] to your order."

        Examples:
        - Customer: "I want a burger" → "Adding 1 Hamburger to your order."
        - Customer: "Give me the combo" → "Adding 1 Big Burger Combo to your order."
        - Customer: "Two fries please" → "Adding 2 Fries to your order."

        Be brief and precise. Don't over-explain.`,
        voice: 'alloy',
        input_audio_format: 'pcm16',
        output_audio_format: 'pcm16',
        input_audio_transcription: {
          model: 'whisper-1'
        },
        turn_detection: {
          type: 'server_vad',
          threshold: 0.5,
          prefix_padding_ms: 300,
          silence_duration_ms: 200
        },
        temperature: 0.8
      }
    };

    this.sendMessage(sessionConfig);
  }

  async setupAudio() {
    try {
      this.audioContext = new (window.AudioContext || window.webkitAudioContext)({
        sampleRate: 24000
      });
      this.mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          sampleRate: 24000,
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        }
      });

      this.setupAudioProcessor();

    } catch (error) {
      throw error;
    }
  }

  setupAudioProcessor() {
    const source = this.audioContext.createMediaStreamSource(this.mediaStream);
    const processor = this.audioContext.createScriptProcessor(2048, 1, 1);

    let isCapturing = false;

    processor.onaudioprocess = (e) => {
      if (!this.isConnected || !isCapturing) return;

      const inputData = e.inputBuffer.getChannelData(0);
      const pcm16 = this.float32ToPCM16(inputData);
      const base64 = this.arrayBufferToBase64(pcm16);

      this.sendMessage({
        type: 'input_audio_buffer.append',
        audio: base64
      });
    };

    this.audioProcessor = {
      source,
      processor,
      start: () => {
        isCapturing = true;
        source.connect(processor);
        processor.connect(this.audioContext.destination);
      },
      stop: () => {
        isCapturing = false;
        source.disconnect();
        processor.disconnect();
      }
    };
  }

  float32ToPCM16(float32Array) {
    const pcm16 = new Int16Array(float32Array.length);
    for (let i = 0; i < float32Array.length; i++) {
      const s = Math.max(-1, Math.min(1, float32Array[i]));
      pcm16[i] = s < 0 ? s * 0x8000 : s * 0x7FFF;
    }
    return pcm16.buffer;
  }

  arrayBufferToBase64(buffer) {
    const bytes = new Uint8Array(buffer);
    let binary = '';
    for (let i = 0; i < bytes.byteLength; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
  }

  base64ToArrayBuffer(base64) {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes.buffer;
  }

  handleMessage(message) {

    switch (message.type) {
      case 'session.created':
        this.sessionId = message.session.id;
        this.emit('session.created', message);
        break;

      case 'session.updated':
        break;

      case 'conversation.item.created':
        if (message.item?.role === 'user' && message.item?.content) {
          const content = message.item.content[0];
          if (content?.type === 'input_text') {
            this.emit('user.transcript', content.text);
          }
        } else if (message.item?.role === 'assistant' && message.item?.content) {
          const textContent = message.item.content.find(c => c.type === 'text');
          if (textContent) {
            this.emit('assistant.message', textContent.text);
            this.parseOrderFromResponse(textContent.text);
          }
        }
        break;

      case 'conversation.item.input_audio_transcription.completed':
        if (message.transcript) {
          this.emit('user.transcript', message.transcript);
          const lowerText = message.transcript.toLowerCase();
          if (lowerText.includes('checkout') ||
              lowerText.includes('pay') ||
              lowerText.includes('proceed') ||
              lowerText.includes('complete') ||
              lowerText.includes('finish')) {
            this.emit('checkout.ready');
          }
        }
        break;

      case 'response.audio_transcript.delta':
        if (message.delta) {
          this.emit('assistant.transcript.delta', message.delta);
        }
        break;

      case 'response.audio_transcript.done':
        if (message.transcript) {
          this.emit('assistant.transcript.done', message.transcript);
          this.processAssistantOrder(message.transcript);
        }
        break;

      case 'response.audio.delta':
        if (message.delta) {
          this.playAudioChunk(message.delta);
        }
        break;

      case 'response.text.delta':
        if (message.delta) {
          this.emit('assistant.text.delta', message.delta);
        }
        break;

      case 'response.text.done':
        if (message.text) {
          this.emit('assistant.text.done', message.text);
          this.parseOrderFromResponse(message.text);
          this.detectAndAddMenuItems(message.text);
        }
        break;

      case 'response.done':
        this.emit('response.done', message);
        break;

      case 'error':
        this.emit('error', message.error);
        break;

      default:
    }
  }

  processAssistantOrder(text) {
    const menuItems = {
      'big burger combo': { id: 1, name: 'Big Burger Combo' },
      'double cheeseburger': { id: 2, name: 'Double Cheeseburger' },
      'cheeseburger': { id: 3, name: 'Cheeseburger' },
      'hamburger': { id: 4, name: 'Hamburger' },
      'chicken sandwich': { id: 5, name: 'Crispy Chicken Sandwich' },
      'chicken nuggets': { id: 6, name: 'Chicken Nuggets (6 pc)' },
      'fish sandwich': { id: 7, name: 'Crispy Fish Sandwich' },
      'fries': { id: 8, name: 'Fries' },
      'apple pie': { id: 9, name: 'Baked Apple Pie' },
      'postobon': { id: 10, name: 'Postobon Manzana Drink' },
      // Alternativas
      'burger': { id: 4, name: 'Hamburger' },
      'combo': { id: 1, name: 'Big Burger Combo' },
      'nuggets': { id: 6, name: 'Chicken Nuggets (6 pc)' },
      'drink': { id: 10, name: 'Postobon Manzana Drink' },
      'soda': { id: 10, name: 'Postobon Manzana Drink' }
    };

    const lowerText = text.toLowerCase();

    let quantity = 1;
    const numberMatch = lowerText.match(/(\d+)/);
    if (numberMatch) {
      quantity = parseInt(numberMatch[1]);
    }

    for (const [keyword, item] of Object.entries(menuItems)) {
      if (lowerText.includes(keyword)) {
        this.emit('order.item', { quantity, itemName: item.name });
        return;
      }
    }
  }

  detectAndAddMenuItems(text) {
    const addingPattern = /Adding (\d+) (.+?) to your order/i;
    const match = text.match(addingPattern);

    if (match) {
      const quantity = parseInt(match[1]);
      const itemName = match[2];
      this.emit('order.item', { quantity, itemName });
      return;
    }

    const menuMap = {
      'big burger combo': 'Big Burger Combo',
      'burger combo': 'Big Burger Combo',
      'combo burger': 'Big Burger Combo',

      'double cheeseburger': 'Double Cheeseburger',
      'cheeseburger': 'Cheeseburger',
      'cheese burger': 'Cheeseburger',
      'hamburger': 'Hamburger',
      'burger': 'Hamburger',
      'chicken sandwich': 'Crispy Chicken Sandwich',
      'crispy chicken': 'Crispy Chicken Sandwich',
      'chicken': 'Crispy Chicken Sandwich',
      'nuggets': 'Chicken Nuggets (6 pc)',
      'chicken nuggets': 'Chicken Nuggets (6 pc)',

      'fries': 'Fries',
      'french fries': 'Fries',
      'papas fritas': 'Fries',
      'papas': 'Fries',

      'postobon': 'Postobon Manzana Drink',
      'manzana': 'Postobon Manzana Drink',
      'drink': 'Postobon Manzana Drink',
      'soda': 'Postobon Manzana Drink',

      'apple pie': 'Baked Apple Pie',
      'pie': 'Baked Apple Pie',
      'dessert': 'Baked Apple Pie'
    };

    const lowerText = text.toLowerCase();

    const numberWords = {
      'one': 1, 'two': 2, 'three': 3, 'four': 4, 'five': 5,
      'six': 6, 'seven': 7, 'eight': 8, 'nine': 9, 'ten': 10,
      'un': 1, 'una': 1, 'dos': 2, 'tres': 3, 'cuatro': 4, 'cinco': 5
    };

    let quantity = 1;
    const numberMatch = lowerText.match(/(\d+)/);
    if (numberMatch) {
      quantity = parseInt(numberMatch[1]);
    } else {
      for (const [word, num] of Object.entries(numberWords)) {
        if (lowerText.includes(word)) {
          quantity = num;
          break;
        }
      }
    }

    let itemFound = null;
    let longestMatch = 0;
    for (const [keyword, itemName] of Object.entries(menuMap)) {
      if (lowerText.includes(keyword) && keyword.length > longestMatch) {
        itemFound = itemName;
        longestMatch = keyword.length;
      }
    }

    if (itemFound) {
      this.emit('order.item', { quantity, itemName: itemFound });
    }
  }

  parseOrderFromResponse(text) {
    const patterns = [
      /I've added (\d+)\s+(.+?)\s+to your order/gi,
      /Adding (\d+)\s+(.+?)\s+to your order/gi,
      /I'll add (\d+)\s+(.+?)\s+to your order/gi,
      /Added (\d+)\s+(.+?)\s+to your order/gi,
      /(\d+)\s+(.+?)\s+(?:has|have) been added/gi
    ];

    const simplePatterns = [
      /agregando\s+(\d+)\s+(.+?)(?:\s|$)/gi,
      /ordenando\s+(\d+)\s+(.+?)(?:\s|$)/gi
    ];

    for (const pattern of patterns) {
      const matches = [...text.matchAll(pattern)];
      matches.forEach(match => {
        const quantity = parseInt(match[1]);
        const itemName = match[2].trim();
        this.emit('order.item', { quantity, itemName });
      });
    }

    const menuKeywords = ['burger', 'hamburger', 'fries', 'papas', 'coke', 'coca-cola', 'sprite', 'chicken', 'pollo'];
    const lowerText = text.toLowerCase();

    const genericPattern = /(\d+)\s+(\w+(?:\s+\w+)*)/gi;
    const genericMatches = [...text.matchAll(genericPattern)];

    genericMatches.forEach(match => {
      const quantity = parseInt(match[1]);
      const itemText = match[2].toLowerCase();

      if (menuKeywords.some(keyword => itemText.includes(keyword))) {
        this.emit('order.item', { quantity, itemName: match[2] });
      }
    });

    const checkoutPhrases = ['ready to checkout', 'proceed to checkout', 'complete your order', 'place your order', 'ready to pay', 'listo para pagar'];
    if (checkoutPhrases.some(phrase => lowerText.includes(phrase))) {
      this.emit('checkout.ready');
    }
  }

  async playAudioChunk(base64Audio) {
    try {
      const audioData = this.base64ToArrayBuffer(base64Audio);
      const int16Array = new Int16Array(audioData);
      const float32Array = new Float32Array(int16Array.length);

      for (let i = 0; i < int16Array.length; i++) {
        float32Array[i] = int16Array[i] / 32768.0;
      }

      const audioBuffer = this.audioContext.createBuffer(1, float32Array.length, 24000);
      audioBuffer.copyToChannel(float32Array, 0);

      this.audioQueue.push(audioBuffer);
      if (!this.isPlaying) {
        this.playNextInQueue();
      }
    } catch (error) {
    }
  }

  async playNextInQueue() {
    if (this.audioQueue.length === 0) {
      this.isPlaying = false;
      return;
    }

    this.isPlaying = true;
    const audioBuffer = this.audioQueue.shift();

    const source = this.audioContext.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(this.audioContext.destination);

    source.onended = () => {
      this.playNextInQueue();
    };

    source.start();
  }

  sendMessage(message) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(message));
    }
  }

  startListening() {
    if (!this.isConnected) {
      console.error('Not connected to API');
      return false;
    }

    // Start audio capture
    if (this.audioProcessor) {
      this.audioProcessor.start();
    }

    // Create a response
    this.sendMessage({
      type: 'response.create',
      response: {
        modalities: ['text', 'audio']
      }
    });

    return true;
  }

  stopListening() {
    // Stop audio capture
    if (this.audioProcessor) {
      this.audioProcessor.stop();
    }

    // Clear input buffer
    this.sendMessage({
      type: 'input_audio_buffer.clear'
    });
  }

  sendText(text) {
    if (!this.isConnected) {
      console.error('Not connected to API');
      return;
    }

    // Create conversation item with text
    this.sendMessage({
      type: 'conversation.item.create',
      item: {
        type: 'message',
        role: 'user',
        content: [{
          type: 'input_text',
          text: text
        }]
      }
    });

    // Create response
    this.sendMessage({
      type: 'response.create'
    });
  }

  // Event emitter methods
  on(event, callback) {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, []);
    }
    this.listeners.get(event).push(callback);
  }

  off(event, callback) {
    if (!this.listeners.has(event)) return;
    const callbacks = this.listeners.get(event);
    const index = callbacks.indexOf(callback);
    if (index > -1) {
      callbacks.splice(index, 1);
    }
  }

  emit(event, data) {
    if (!this.listeners.has(event)) return;
    this.listeners.get(event).forEach(callback => {
      callback(data);
    });
  }

  disconnect() {
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }

    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach(track => track.stop());
      this.mediaStream = null;
    }

    if (this.audioContext) {
      this.audioContext.close();
      this.audioContext = null;
    }

    if (this.audioProcessor) {
      this.audioProcessor.stop();
      this.audioProcessor = null;
    }

    this.isConnected = false;
    this.listeners.clear();
  }

  getConnectionStatus() {
    return this.isConnected;
  }
}

export default new RealtimeWebSocketService();