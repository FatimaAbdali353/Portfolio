import { useState, useEffect } from 'react'
import { FaDownload } from "react-icons/fa";
import { useTheme } from "../../context/ThemeContext";
import logo from "../FH-logo.png"; // Correct relative import path
import "./Nav.css";

export default function Nav() {

  const [scrolled, setScrolled] = useState(false);

  const { theme, toggleTheme } = useTheme();


  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 30);

    window.addEventListener('scroll', onScroll, { passive: true });

    return () => window.removeEventListener('scroll', onScroll);
  }, []);


  return (
    <header className="nav-header" data-scrolled={scrolled}>
      <div className="nav-container">

        {/* Logo Image */}
        <a href="#home" className="nav-logo-link">
          <img src={logo} alt="Logo" className="nav-logo-img" />
        </a>

        <nav className="nav-links-wrapper">

          {[
            ['About', '#home'], 
          
            ['Experience', '#work'], 
            ['Projects', '#projects'], 
            ['Contact', '#contact']
          ].map(([label, href]) => (
            <a 
              key={label} 
              href={href} 
              className="nav-link-item"
            >
              {label}
            </a>
          ))}


          {/* Theme Toggle Button */}
          <button
            className="theme-toggle"
            onClick={toggleTheme}
            aria-label="Toggle theme"
          >
            {theme === "dark" ? "☀️" : "🌙"}
          </button>


          <a
            href="/FatimaHasan_CV.pdf"
            download="FatimaHasan_CV.pdf"
            className="btn-nav-download"
          >
            <FaDownload size={12} />
            <span>Download CV</span>
          </a>

        </nav>

      </div>
    </header>
  )
}