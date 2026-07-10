import { useState, useEffect } from 'react'
import { FaDownload } from "react-icons/fa";
import "./Nav.css"; // Relative path import for internal directory matching

export default function Nav() {
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 30)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  return (
    <header className="nav-header" data-scrolled={scrolled}>
      <div className="nav-container">
        {/* Logo mark */}
        <svg width="28" height="22" viewBox="0 0 28 22" fill="none">
          <path d="M2 2L14 20L26 2" stroke="var(--accent-light)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
          <path d="M8 2H26" stroke="var(--accent-light)" strokeWidth="2.5" strokeLinecap="round"/>
        </svg>

        <nav className="nav-links-wrapper">
          {[
            ['Home', '#home'], 
            ['About', '#about'], 
            ['Experience', '#work'], 
            ['Projects', '#projects'], 
            ['Contact', '#contact']
          ].map(([label, href]) => (
            <a key={label} href={href} className="nav-link-item">
              {label}
            </a>
          ))}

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