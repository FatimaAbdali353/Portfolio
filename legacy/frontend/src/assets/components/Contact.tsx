import Reveal from "./animations/Reveal";
import {
  FaEnvelope,
  FaLinkedin,
  FaGithub,
  FaPhone,
} from "react-icons/fa";
import "./Contact.css"; 


const contactLinks = [
  {
    label: "Email",
    value: "fatimaabdali353@gmail.com",
    href: "mailto:fatimaabdali353@gmail.com",
    icon: <FaEnvelope />,
  },
  {
    label: "LinkedIn",
    value: "fatimahasan1",
    href: "https://www.linkedin.com/in/fatimahasan1",
    icon: <FaLinkedin />,
  },
  {
    label: "GitHub",
    value: "FatimaAbdali353",
    href: "https://github.com/FatimaAbdali353",
    icon: <FaGithub />,
  },
  {
    label: "Phone",
    value: "+973 3530 3815",
    href: "tel:+97335303815",
    icon: <FaPhone />,
  },
];

export default function Contact() {
  return (
    <section id="contact" className="contact-section">
      <div className="contact-header">
        <Reveal delay={0.15}>
          <>
            <p>Get In Touch</p>
            <h2>Let's work together</h2>
            <p className="contact-subtitle">
              I'm always open to discussing software development opportunities,
              internships, full-stack projects, or collaborations. Feel free to
              reach out!
            </p>
          </>
        </Reveal>
      </div>

      <div className="contact-grid">
        {contactLinks.map((link, index) => (
          <Reveal key={link.label} delay={index * 0.1}>
            <ContactCard link={link} />
          </Reveal>
        ))}
      </div>
    </section>
  );
}

interface ContactLink {
  label: string;
  value: string;
  href: string;
  icon: React.ReactNode;
}

function ContactCard({ link }: { link: ContactLink }) {
  const action =
    link.label === "Email"
      ? "Send Email →"
      : link.label === "LinkedIn"
      ? "View Profile →"
      : link.label === "GitHub"
      ? "View Repository →"
      : "Call Me →";

  return (
    <a
      href={link.href}
      target={link.href.startsWith("http") ? "_blank" : "_self"}
      rel="noopener noreferrer"
      className="contact-card-link"
    >
      <div className="contact-icon-box">
        {link.icon}
      </div>

      <div className="contact-text-content">
        <p className="contact-label">{link.label}</p>
        <p className="contact-value">{link.value}</p>
        <div className="contact-action-container">
          <span className="contact-action-text">{action}</span>
        </div>
      </div>
    </a>
  );
}