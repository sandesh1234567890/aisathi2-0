'use client';

import React, { useState, useRef, useEffect } from 'react';
import { Camera, Mic, Send, RefreshCw, Smartphone, AlertTriangle, Bot, MessageSquare } from 'lucide-react';
import { marked } from 'marked';
import axios from 'axios';

type ViewState = 'upload' | 'loading' | 'result' | 'error';
type Mode = 'app_help' | 'fact_check';

export default function Home() {
  const [view, setView] = useState<ViewState>('upload');
  const [mode, setMode] = useState<Mode>('app_help');
  const [language, setLanguage] = useState<string>('Marathi');
  const [image, setImage] = useState<string | null>(null);
  const [mimeType, setMimeType] = useState<string | null>(null);
  const [userNote, setUserNote] = useState<string>('');
  const [aiResponse, setAiResponse] = useState<string>('');
  const [loadingText, setLoadingText] = useState<string>('Analyzing...');
  const [followUpQuery, setFollowUpQuery] = useState<string>('');
  const [chatHistory, setChatHistory] = useState<{ role: 'user' | 'model', text: string }[]>([]);
  const [isListening, setIsListening] = useState<boolean>(false);
  const [activeInput, setActiveInput] = useState<'userNote' | 'followUp'>('userNote');

  // Refs for file input
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Constants
  const languages = ['Marathi', 'Hindi', 'English'];

  const placeholders = {
    'English': {
      app: "e.g., I forgot my password, or How do I login?",
      fact: "e.g., Is this job offer real?",
      upload: "Tap to Upload Photo",
      question: "Add a question? (Optional)",
      analyzing: "Please wait, analyzing the image..."
    },
    'Hindi': {
      app: "उदा. मैं पासवर्ड भूल गया, या लॉग इन कैसे करूँ?",
      fact: "उदा. क्या यह नौकरी का प्रस्ताव असली है?",
      upload: "फोटो अपलोड करने के लिए टैप करें",
      question: "कोई प्रश्न पूछें? (वैकल्पिक)",
      analyzing: "कृपया प्रतीक्षा करें, हम जांच कर रहे हैं..."
    },
    'Marathi': {
      app: "उदा. पासवर्ड विसरलो, आता काय करू? किंवा लॉगिन कसे करायचे?",
      fact: "उदा. ही बातमी खरी आहे का?",
      upload: "फोटो अपलोड करण्यासाठी येथे टॅप करा",
      question: "काही प्रश्न आहेत का? (ऐच्छिक)",
      analyzing: "कृपया प्रतीक्षा करा, आम्ही तपासत आहोत..."
    }
  };

  const currentPlaceholder = placeholders[language as keyof typeof placeholders] || placeholders['English'];

  // Speech Recognition Handling
  useEffect(() => {
    if (typeof window !== 'undefined' && (window as any).webkitSpeechRecognition) {
      const recognition = new (window as any).webkitSpeechRecognition();
      recognition.continuous = false;
      recognition.interimResults = false;

      recognition.onstart = () => setIsListening(true);
      recognition.onend = () => setIsListening(false);

      recognition.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript;
        if (activeInput === 'userNote') {
          setUserNote(prev => prev + (prev ? ' ' : '') + transcript);
        } else {
          setFollowUpQuery(prev => prev + (prev ? ' ' : '') + transcript);
        }
      };

      (window as any).recognition = recognition;
    }
  }, [activeInput]);

  const toggleSpeech = (target: 'userNote' | 'followUp') => {
    const recognition = (window as any).recognition;
    if (!recognition) {
      alert("Voice typing not supported in this browser.");
      return;
    }

    if (isListening) {
      recognition.stop();
    } else {
      setActiveInput(target);
      const langMap: Record<string, string> = { 'English': 'en-IN', 'Hindi': 'hi-IN', 'Marathi': 'mr-IN' };
      recognition.lang = langMap[language] || 'en-IN';
      recognition.start();
    }
  };

  // Image Handling
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const result = event.target?.result as string;
      const base64 = result.split(',')[1];
      setImage(result);
      setMimeType(file.type);

      // Start Analysis
      setLoadingText(currentPlaceholder.analyzing);
      setView('loading');
      analyzeImage(base64, file.type, userNote);
    };
    reader.readAsDataURL(file);
  };

  const analyzeImage = async (base64: string, mime: string, note: string) => {
    try {
      let promptText = "";

      if (mode === 'app_help') {
        promptText = `
          You are a patient, friendly tech support assistant for an elderly person in India.
          Language specific instruction: Please Answer in ${language}.
          
          The user has uploaded a screenshot of an app or website.
          User's specific question/context: "${note}". 
          
          Please use this exact format with headers:
          ### 1. What is this?
          ### 2. Answer to your Question
          ### 3. Steps to Follow
          ### 4. Filling the Form (if applicable)
          
          Keep it simple. Avoid technical jargon.
        `;
      } else {
        // Enhanced Fact Check Mode
        promptText = `
          You are a forensic image analyst and digital safety expert helping a user in India.
          Language specific instruction: Please Answer in ${language}.
          
          Analyze the uploaded image (WhatsApp forward, news clipping, offer, etc.) for authenticity.
          User's specific question: "${note}".

          Look for:
          - Inconsistent lighting or shadows.
          - AI generation artifacts (hands, text rendering).
          - Contextual logic errors.
          - Metadata clues (if visible).

          Please use this exact format with headers:

          ### 1. Verdict
          (Start with "LIKELY REAL", "LIKELY FAKE", or "UNSURE/BE CAREFUL")

          ### 2. Evidence
          (List visual anomalies or consistent features found)

          ### 3. Safety Check / What should I do?
          (Advice: Delete, Verify with bank, etc.)
        `;
      }

      const response = await axios.post('/api/gemini', {
        prompt: promptText,
        image: base64,
        mimeType: mime
      });

      setAiResponse(response.data.text);
      setChatHistory([]); // Clear previous chat on new analysis
      setView('result');

    } catch (error) {
      console.error(error);
      setView('error');
    }
  };

  const handleFollowUp = async () => {
    if (!followUpQuery.trim() || !image) return;

    const query = followUpQuery;
    setFollowUpQuery('');

    // Optimistic Update
    setChatHistory(prev => [...prev, { role: 'user', text: query }]);

    try {
      const promptText = `
        The user has a follow-up question about the previously analyzed image.
        Language: ${language}.
        User Question: "${query}".
        
        Answer simply and clearly.
      `;

      // Note: In a real app, we'd send chat history, but for now we just send the image + new prompt
      // or we could depend on the client keeping context. 
      // Since the API is stateless, we re-send the image context implicitly by asking about "the image".
      // Ideally we should pass the image again if the API requires it for *every* turn, 
      // or use a multi-turn chat session if supported. 
      // For this simple migration, we re-send the image with the new prompt.

      const response = await axios.post('/api/gemini', {
        prompt: promptText,
        image: image.split(',')[1],
        mimeType: mimeType
      });

      setChatHistory(prev => [...prev, { role: 'model', text: response.data.text }]);
    } catch (error) {
      console.error(error);
      setChatHistory(prev => [...prev, { role: 'model', text: "Sorry, I encountered an error answering that." }]);
    }
  };

  const resetApp = () => {
    setImage(null);
    setMimeType(null);
    setUserNote('');
    setAiResponse('');
    setChatHistory([]);
    setView('upload');
  };

  // Render Helpers
  const renderMarkdown = (text: string) => {
    return { __html: marked.parse(text) as string };
  };

  return (
    <main className="min-h-screen flex flex-col max-w-4xl mx-auto px-4 py-6">

      {/* Navbar */}
      <nav className="flex justify-between items-center mb-6 py-4 border-b border-gray-700 bg-[#121212] sticky top-0 z-50">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-gradient-to-b from-[#FF9933] via-white to-[#138808] flex items-center justify-center border border-gray-500">
            {/* Simple Logo Placeholder */}
            <div className="text-black font-bold text-xs">DS</div>
          </div>
          <span className="text-2xl font-bold text-white">Digital Saathi <span className="text-sm font-normal text-gray-400 block sm:inline">| India</span></span>
        </div>
        {view !== 'upload' && (
          <button onClick={resetApp} className="bg-gray-700 hover:bg-gray-600 text-white px-4 py-2 rounded-lg flex items-center gap-2">
            <RefreshCw className="w-5 h-5" />
            <span className="hidden sm:inline">Start Over</span>
          </button>
        )}
      </nav>

      {/* VIEW: UPLOAD */}
      {view === 'upload' && (
        <div className="animate-fade-in">
          {/* Language Config */}
          <div className="mb-8">
            <label className="block text-gray-400 text-sm font-bold mb-2 uppercase">Language / भाषा</label>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="bg-[#2A2A2A] border-2 border-[#444] text-white text-lg p-3 rounded-xl w-full md:w-64 outline-none focus:border-[#FF9933]"
            >
              {languages.map(l => <option key={l} value={l}>{l}</option>)}
            </select>
          </div>

          {/* Mode Selection */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
            <div
              onClick={() => setMode('app_help')}
              className={`p-6 rounded-2xl cursor-pointer flex items-center gap-4 border-2 transition-all ${mode === 'app_help' ? 'border-[#FF9933] bg-[#2A2A2A] scale-105' : 'border-[#444] bg-[#1E1E1E] opacity-70'}`}
            >
              <div className="bg-blue-900/50 p-3 rounded-full">
                <Smartphone className="w-8 h-8 text-blue-400" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-blue-400">App Help</h2>
                <p className="text-gray-400 text-sm">{language === 'Hindi' ? 'ऐप मदद' : 'How to use apps'}</p>
              </div>
            </div>

            <div
              onClick={() => setMode('fact_check')}
              className={`p-6 rounded-2xl cursor-pointer flex items-center gap-4 border-2 transition-all ${mode === 'fact_check' ? 'border-[#FF9933] bg-[#2A2A2A] scale-105' : 'border-[#444] bg-[#1E1E1E] opacity-70'}`}
            >
              <div className="bg-red-900/50 p-3 rounded-full">
                <AlertTriangle className="w-8 h-8 text-red-400" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-red-400">Real or Fake?</h2>
                <p className="text-gray-400 text-sm">{language === 'Hindi' ? 'सच या झूठ?' : 'Check scams/news'}</p>
              </div>
            </div>
          </div>

          {/* Upload Area */}
          <div
            onClick={() => fileInputRef.current?.click()}
            className="border-4 border-dashed border-[#444] hover:border-[#FF9933] hover:bg-[#252525] bg-[#1E1E1E] rounded-3xl p-10 text-center cursor-pointer mb-8 transition-colors group"
          >
            <input
              type="file"
              ref={fileInputRef}
              accept="image/*"
              className="hidden"
              onChange={handleFileChange}
            />
            <div className="w-20 h-20 bg-[#333] rounded-full flex items-center justify-center mx-auto mb-4 group-hover:bg-[#444]">
              <Camera className="w-10 h-10 text-[#FF9933]" />
            </div>
            <h2 className="text-white text-2xl mb-1">{currentPlaceholder.upload}</h2>
            <p className="text-gray-400">Screenshot, Form, or Message</p>
          </div>

          {/* Text Input */}
          <div className="bg-[#1E1E1E] p-4 rounded-xl border border-gray-700">
            <label className="flex items-center gap-2 text-gray-400 text-sm font-bold mb-2">
              <MessageSquare className="w-4 h-4" />
              <span>{currentPlaceholder.question}</span>
            </label>
            <div className="relative">
              <textarea
                value={userNote}
                onChange={(e) => setUserNote(e.target.value)}
                placeholder={mode === 'app_help' ? currentPlaceholder.app : currentPlaceholder.fact}
                className="w-full bg-[#2A2A2A] border-2 border-[#444] text-white text-lg p-4 rounded-xl h-32 resize-none outline-none focus:border-[#FF9933] pr-16"
              />
              <button
                onClick={() => toggleSpeech('userNote')}
                className={`absolute bottom-3 right-3 w-12 h-12 rounded-full flex items-center justify-center transition-colors shadow-lg border border-gray-600 ${isListening && activeInput === 'userNote' ? 'bg-red-600 animate-pulse border-red-400' : 'bg-[#333] hover:bg-[#444]'}`}
              >
                <Mic className="w-6 h-6 text-[#FF9933]" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* VIEW: LOADING */}
      {view === 'loading' && (
        <div className="text-center py-20 animate-fade-in">
          <div className="relative w-64 mx-auto mb-8 rounded-xl overflow-hidden border-4 border-[#333]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={image || ''} alt="Scanning" className="w-full opacity-50" />
            <div className="scanner-line absolute top-0 left-0 w-full h-1 bg-[#FF9933] shadow-[0_0_15px_#FF9933]"></div>
          </div>
          <h2 className="text-3xl text-white mb-4">Analyzing...</h2>
          <p className="text-xl text-gray-400">{loadingText}</p>
        </div>
      )}

      {/* VIEW: RESULT */}
      {view === 'result' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 animate-fade-in">
          {/* Image Column */}
          <div className="order-2 md:order-1">
            <div className="sticky top-24">
              <p className="text-sm font-bold text-gray-500 mb-2 uppercase tracking-wider">Your Photo</p>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={image || ''} alt="Uploaded" className="w-full rounded-xl border-2 border-gray-700 shadow-2xl" />
            </div>
          </div>

          {/* Content Column */}
          <div className="order-1 md:order-2">
            <div className="bg-[#1E1E1E] border border-gray-700 rounded-2xl p-6 shadow-xl">
              <div className="flex items-center gap-3 mb-6 border-b border-gray-700 pb-4">
                <div className="w-10 h-10 rounded-full bg-[#FF9933] flex items-center justify-center text-black font-bold">
                  <Bot className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="text-xl text-white">Guide / सलाह</h2>
                  <p className="text-sm text-gray-400">Here is what you need to know</p>
                </div>
              </div>

              {/* AI Output */}
              <div
                className="prose prose-invert max-w-none prose-lg text-gray-200"
                dangerouslySetInnerHTML={renderMarkdown(aiResponse)}
              />

              {/* Chat History */}
              {chatHistory.map((msg, idx) => (
                <div key={idx} className={`mt-4 p-4 rounded-xl border-l-4 ${msg.role === 'user' ? 'bg-[#252525] border-[#FF9933]' : 'bg-[#2A2A2A] border-blue-500'}`}>
                  <strong className={msg.role === 'user' ? 'text-[#FF9933]' : 'text-blue-400'}>{msg.role === 'user' ? 'You' : 'Assistant'}:</strong>
                  <div className="mt-1 prose prose-invert" dangerouslySetInnerHTML={renderMarkdown(msg.text)}></div>
                </div>
              ))}

              {/* Follow Up */}
              <div className="mt-8 border-t border-gray-700 pt-6">
                <h3 className="text-lg text-[#FF9933] mb-3">Ask a follow-up question:</h3>
                <div className="relative mb-4">
                  <textarea
                    value={followUpQuery}
                    onChange={(e) => setFollowUpQuery(e.target.value)}
                    placeholder="Type or speak here..."
                    className="w-full bg-[#2A2A2A] border-2 border-[#444] text-white text-lg p-3 rounded-xl h-24 resize-none outline-none focus:border-[#FF9933] pr-16"
                  />
                  <button
                    onClick={() => toggleSpeech('followUp')}
                    className={`absolute bottom-3 right-3 w-12 h-12 rounded-full flex items-center justify-center transition-colors shadow-lg border border-gray-600 ${isListening && activeInput === 'followUp' ? 'bg-red-600 animate-pulse border-red-400' : 'bg-[#333] hover:bg-[#444]'}`}
                  >
                    <Mic className="w-6 h-6 text-[#FF9933]" />
                  </button>
                </div>
                <button
                  onClick={handleFollowUp}
                  className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 px-6 rounded-xl w-full flex items-center justify-center gap-2"
                >
                  <Send className="w-5 h-5" />
                  Ask Question
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* VIEW: ERROR */}
      {view === 'error' && (
        <div className="text-center py-10 bg-red-900/20 rounded-xl border border-red-500/50 mt-10">
          <AlertTriangle className="w-16 h-16 text-red-400 mx-auto mb-4" />
          <h3 className="text-red-200 text-2xl mb-2">Something went wrong</h3>
          <p className="text-red-300 mb-6">We couldn't read the image. Please try again.</p>
          <button onClick={resetApp} className="bg-gray-700 px-6 py-2 rounded-lg text-white font-bold">Try Again</button>
        </div>
      )}

    </main>
  );
}
