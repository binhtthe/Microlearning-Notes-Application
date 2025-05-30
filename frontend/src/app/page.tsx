"use client";

import { useEffect } from 'react';
import Link from 'next/link';

export default function Home() {
  useEffect(() => {
    // Navbar scroll effect
    const handleScroll = () => {
      const navbar = document.getElementById('navbar');
      if (navbar) {
        if (window.scrollY > 50) {
          navbar.classList.add('scrolled');
        } else {
          navbar.classList.remove('scrolled');
        }
      }
    };

    // Intersection Observer for fade-in animations
    const observerOptions = {
      threshold: 0.1,
      rootMargin: '0px 0px -100px 0px'
    };

    const observer = new IntersectionObserver(function(entries) {
      entries.forEach(entry => {
        if (entry.isIntersecting && entry.target instanceof HTMLElement) {
          entry.target.style.opacity = '1';
          entry.target.style.transform = 'translateY(0)';
        }
      });
    }, observerOptions);

    // Observe all feature cards and steps
    document.querySelectorAll('.feature-card, .step').forEach(el => {
      if (el instanceof HTMLElement) {
        el.style.opacity = '0';
        el.style.transform = 'translateY(20px)';
        el.style.transition = 'opacity 0.6s ease, transform 0.6s ease';
        observer.observe(el);
      }
    });

    // Add floating animation to brain icons
    document.querySelectorAll('.feature-icon').forEach((icon, index) => {
      if (icon instanceof HTMLElement) {
        icon.style.animation = `float ${3 + index * 0.5}s ease-in-out infinite`;
        icon.style.animationDelay = `${index * 0.2}s`;
      }
    });

    // Brain visual color transitions
    const initBrainAnimations = () => {
      const brainVisual = document.querySelector('.brain-visual');
      const colors = [
        'var(--color-neural)',
        'var(--color-focus)',
        'var(--color-calm)',
        'var(--color-depth)'
      ];
      
      let currentIndex = 0;
      
      const interval = setInterval(() => {
        currentIndex = (currentIndex + 1) % colors.length;
        if (brainVisual instanceof HTMLElement) {
          brainVisual.style.background = colors[currentIndex];
          brainVisual.style.transition = 'background 2s ease-in-out';
        }
      }, 5000);

      return interval;
    };

    // Initialize floating cards animations
    const initFloatingCards = () => {
      const cards = document.querySelectorAll('.floating-card');
      const colors = [
        'var(--success-green)',
        'var(--focus-blue)', 
        'var(--memory-purple)',
        'var(--secondary-amber)'
      ];
      
      const intervals: number[] = [];
      
      cards.forEach((card, index) => {
        if (card instanceof HTMLElement) {
          card.style.borderLeftColor = colors[index];
          
          const interval = window.setInterval(() => {
            card.style.boxShadow = `var(--shadow-md), 0 0 20px ${colors[index]}20`;
            setTimeout(() => {
              card.style.boxShadow = 'var(--shadow-md)';
            }, 1000);
          }, 3000 + (index * 750));
          
          intervals.push(interval);
        }
      });

      return intervals;
    };

    // Smooth scrolling for anchor links
    const handleAnchorClick = (e: MouseEvent) => {
      if (e.target instanceof HTMLAnchorElement) {
        const href = e.target.getAttribute('href');
        if (href && href.startsWith('#')) {
          e.preventDefault();
          const target = document.querySelector(href);
          if (target) {
            target.scrollIntoView({
              behavior: 'smooth',
              block: 'start'
            });
          }
        }
      }
    };

    // Enhanced button interactions
    const handleButtonHover = (e: MouseEvent) => {
      if (e.target instanceof HTMLElement) {
        e.target.style.transform = 'translateY(-2px)';
      }
    };

    const handleButtonLeave = (e: MouseEvent) => {
      if (e.target instanceof HTMLElement) {
        e.target.style.transform = 'translateY(0)';
      }
    };

    // Add event listeners
    window.addEventListener('scroll', handleScroll);
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
      anchor.addEventListener('click', handleAnchorClick as EventListener);
    });
    document.querySelectorAll('.btn, .btn-primary, .btn-secondary').forEach(button => {
      button.addEventListener('mouseenter', handleButtonHover as EventListener);
      button.addEventListener('mouseleave', handleButtonLeave as EventListener);
    });

    // Initialize animations
    const brainInterval = initBrainAnimations();
    const cardIntervals = initFloatingCards();

    // Cleanup function
    return () => {
      window.removeEventListener('scroll', handleScroll);
      document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.removeEventListener('click', handleAnchorClick as EventListener);
      });
      document.querySelectorAll('.btn, .btn-primary, .btn-secondary').forEach(button => {
        button.removeEventListener('mouseenter', handleButtonHover as EventListener);
        button.removeEventListener('mouseleave', handleButtonLeave as EventListener);
      });
      observer.disconnect();
      clearInterval(brainInterval);
      cardIntervals.forEach(interval => clearInterval(interval));
    };
  }, []);

  return (
    <>
      {/* Navbar */}
      <nav id="navbar" className="fixed w-full py-4 px-6 flex justify-between items-center transition-all duration-300 z-50">
        <div className="text-2xl font-bold">MicroNotes</div>
        <div className="hidden md:flex space-x-6">
          <a href="#features" className="hover:text-blue-500 transition-colors">Features</a>
          <a href="#how-it-works" className="hover:text-blue-500 transition-colors">How It Works</a>
          <a href="#pricing" className="hover:text-blue-500 transition-colors">Pricing</a>
          <a href="#testimonials" className="hover:text-blue-500 transition-colors">Testimonials</a>
          <Link href="/dashboard" className="text-blue-600 font-medium hover:text-blue-700 transition-colors">Dashboard</Link>
        </div>
        <div>
          <Link href="/login" className="text-blue-600 hover:text-blue-700 mr-4 transition-colors">Login</Link>
          <Link href="/register" className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-md transition-colors">Sign Up</Link>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="hero">
        <div className="hero-container">
          <div className="hero-content">
            <h1>Transform Your Learning with <span className="gradient-text">AI-Powered Intelligence</span></h1>
            <p>MicroNotes uses neuroscience and AI to help you remember 90% of what you learn. Turn your notes into lasting knowledge with our smart learning system.</p>
            <div className="hero-buttons">
              <Link href="/register" className="btn btn-primary">
                Start Learning Smarter
                <i className="fas fa-rocket"></i>
              </Link>
              <a href="#features" className="btn btn-secondary">See How It Works</a>
            </div>
          </div>
          <div className="hero-visual">
            <div className="brain-visual">
              <div className="floating-cards">
                <div className="floating-card">📝 Smart Notes</div>
                <div className="floating-card">🔗 AI Connections</div>
                <div className="floating-card">🧠 Memory Boost</div>
                <div className="floating-card">📊 Analytics</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="features" id="features">
        <div className="section-header">
          <h2>Learn Smarter, Not Harder</h2>
          <p>MicroNotes transforms how you capture, connect, and retain knowledge using proven brain science</p>
        </div>
        <div className="features-grid">
          <div className="feature-card">
            <div className="feature-icon">⚛️</div>
            <h3>Atomic Knowledge</h3>
            <p>AI breaks down complex notes into bite-sized &quot;atoms&quot; of knowledge that your brain can easily process and remember.</p>
          </div>
          <div className="feature-card">
            <div className="feature-icon">🧠</div>
            <h3>Smart Review System</h3>
            <p>Personalized spaced repetition shows you exactly what to review and when, based on your unique forgetting curve.</p>
          </div>
          <div className="feature-card">
            <div className="feature-icon">🔗</div>
            <h3>Knowledge Graph</h3>
            <p>Visualize connections between concepts and discover knowledge gaps with our interactive learning map.</p>
          </div>
          <div className="feature-card">
            <div className="feature-icon">📊</div>
            <h3>Learning Analytics</h3>
            <p>Track your progress with insights on retention rates, study patterns, and personalized improvement suggestions.</p>
          </div>
        </div>
      </section>

      {/* How It Works Section */}
      <section className="how-it-works" id="how-it-works">
        <div className="section-header">
          <h2>Your Learning Journey</h2>
          <p>Four simple steps to transform your notes into lasting knowledge</p>
        </div>
        <div className="steps-container">
          <div className="step">
            <div className="step-number">1</div>
            <h3>Take Notes</h3>
            <p>Capture knowledge using Cornell, mind maps, or your preferred method</p>
          </div>
          <div className="step">
            <div className="step-number">2</div>
            <h3>AI Extracts Atoms</h3>
            <p>Our AI identifies key concepts and creates memorable knowledge units</p>
          </div>
          <div className="step">
            <div className="step-number">3</div>
            <h3>Smart Review</h3>
            <p>Review at optimal times based on your personal forgetting curve</p>
          </div>
          <div className="step">
            <div className="step-number">4</div>
            <h3>Build Connections</h3>
            <p>See how ideas connect and apply knowledge in real contexts</p>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="cta">
        <h2>Ready to Remember 90% of What You Learn?</h2>
        <p>Join thousands of students and professionals learning smarter with MicroNotes</p>
        <div className="flex flex-col sm:flex-row justify-center gap-4 mt-6">
          <Link href="/register" className="btn">Start Your Free Trial</Link>
          <Link href="/dashboard" className="btn btn-outline">Go to Dashboard</Link>
        </div>
      </section>

      {/* Footer */}
      <footer>
        <div className="footer-container">
          <div className="footer-section">
            <h4>Product</h4>
            <a href="#features">Features</a>
            <a href="#pricing">Pricing</a>
            <a href="#how-it-works">How it Works</a>
            <a href="#testimonials">Testimonials</a>
          </div>
          <div className="footer-section">
            <h4>Company</h4>
            <a href="#about">About Us</a>
            <a href="#blog">Blog</a>
            <a href="#careers">Careers</a>
            <a href="#contact">Contact</a>
          </div>
          <div className="footer-section">
            <h4>Resources</h4>
            <a href="#help">Help Center</a>
            <a href="#tutorials">Tutorials</a>
            <a href="#api">API Docs</a>
            <a href="#community">Community</a>
          </div>
          <div className="footer-section">
            <h4>Legal</h4>
            <a href="#privacy">Privacy Policy</a>
            <a href="#terms">Terms of Service</a>
            <a href="#security">Security</a>
            <a href="#gdpr">GDPR</a>
          </div>
        </div>
        <div className="footer-bottom">
          <p>&copy; {new Date().getFullYear()} MicroNotes. All rights reserved. Made with 🧠 for better learning.</p>
        </div>
      </footer>
    </>
  );
}
