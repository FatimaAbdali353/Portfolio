import { useEffect, useState } from "react";
import Reveal from "./animations/Reveal";
import "./Hero.css";

const roles = [
  "Software Developer.",
  "Full-Stack Developer.",
  "React Developer.",
  "ASP .NET Developer.",
  "ERP Odoo Developer",
];

export default function Hero() {
  const [roleIndex, setRoleIndex] = useState(0);
  const [displayed, setDisplayed] = useState("");
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const target = roles[roleIndex];
    let timeout: ReturnType<typeof setTimeout>;

    if (!deleting && displayed.length < target.length) {
      timeout = setTimeout(() => {
        setDisplayed(target.slice(0, displayed.length + 1));
      }, 70);
    } 
    else if (!deleting && displayed.length === target.length) {
      timeout = setTimeout(() => {
        setDeleting(true);
      }, 2200);
    } 
    else if (deleting && displayed.length > 0) {
      timeout = setTimeout(() => {
        setDisplayed(displayed.slice(0, -1));
      }, 40);
    } 
    else if (deleting && displayed.length === 0) {
      setDeleting(false);
      setRoleIndex((i) => (i + 1) % roles.length);
    }

    return () => clearTimeout(timeout);
  }, [displayed, deleting, roleIndex]);

  return (
    <section id="home" className="hero-section">
      {/* Background glow */}
      <div className="hero-glow" />

      <div className="hero-container">
        {/* Greeting */}
        <Reveal delay={0}>
          <p className="hero-greeting">
            Hello! I'm <span>Fatima Hasan</span>
          </p>
        </Reveal>

        {/* Profile */}
        <Reveal delay={0.15} float>
          <div className="hero-avatar">👩🏻‍💻</div>
        </Reveal>

        {/* Main title */}
        <Reveal delay={0.3}>
          <h1 className="hero-title">
            Building ideas into
            <br />
            <span>real-world software.</span>
          </h1>
        </Reveal>

        {/* Description */}
        <Reveal delay={0.45}>
          <p className="hero-desc">
            Passionate about creating modern web, mobile, and desktop applications that solve real-world problems.
          </p>
        </Reveal>

        {/* Typewriter */}
        <Reveal delay={0.6}>
          <h2 className="hero-typewriter">
            I'm a {displayed}
            <span className="cursor-blink" />
          </h2>
        </Reveal>

        {/* Education */}
        <Reveal delay={0.75}>
          <p className="hero-edu">
            ICT (Programming) graduate from Bahrain Polytechnic with experience in React, ASP.NET, C#, Java, SQL, and Odoo.
          </p>
        </Reveal>

        {/* Buttons */}
        <Reveal delay={0.9}>
          <div className="hero-buttons">
            <a href="#projects" className="btn-view-projects">
              View Projects →
            </a>
            <a href="/FatimaHasan_CV.pdf" download="FatimaHasan_CV.pdf" className="btn-download-cv">
              Download CV
            </a>
          </div>
        </Reveal>

        {/* Social links */}
        <Reveal delay={1.05}>
          <div className="hero-socials">
            <a href="https://github.com/FatimaAbdali353" target="_blank" rel="noreferrer">
              GitHub
            </a>
            <a href="https://linkedin.com/in/fatimahasan1" target="_blank" rel="noreferrer">
              LinkedIn
            </a>
            <a href="mailto:fatimaabdali353@gmail.com">
              Email
            </a>
          </div>
        </Reveal>

        {/* Statistics */}
        <Reveal delay={1.2}>
          <div className="hero-stats">
            {[
              ["8+", "Projects"],
              ["2", "Internships"],
              ["3.89", "GPA"],
              ["10+", "Technologies"],
            ].map(([number, label]) => (
              <div key={label} className="stat-box">
                <h3>{number}</h3>
                <p>{label}</p>
              </div>
            ))}
          </div>
        </Reveal>
      </div>
    </section>
  );
}

function AboutInline() {
  return (
    <div className="about-card">
      <p className="about-tag">About Me</p>
      <h3 className="about-title">
        I transform ideas into<br />
        <span>reliable software solutions.</span>
      </h3>
      <p className="about-desc">
        I'm Fatima Hasan, a Software Developer and ICT (Programming) graduate from Bahrain Polytechnic.
        I enjoy building full-stack web, desktop, and mobile applications that solve practical problems.
        My experience includes React, ASP.NET, C#, Java, Swift, SQL, and Odoo ERP development.
      </p>
      <p className="about-desc" style={{ marginBottom: 0 }}>
        Throughout my academic projects and internships, I have developed business systems, ERP customizations,
        mobile applications, and AI-assisted platforms. I enjoy learning new technologies and continuously improving
        my software engineering skills.
      </p>

      <div className="skills-container">
        {[
          "Figma", "React", "ASP.NET Core", "C#", "Java", "Swift",
          "SQL", "Odoo", "Angular", "TypeScript", "Firebase", "Python", "Git"
        ].map((skill) => (
          <span key={skill} className="skill-tag">
            {skill}
          </span>
        ))}
      </div>

      <div className="about-buttons">
        <a href="mailto:fatimaabdali353@gmail.com" className="btn-contact">
          Get in touch ↗
        </a>
        <a href="/FatimaHasan_CV.pdf" download="FatimaHasan_CV.pdf" className="btn-about-cv">
          Download CV
        </a>
      </div>
    </div>
  );
}