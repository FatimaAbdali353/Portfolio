import { useState, useEffect } from 'react'
import Reveal from "./animations/Reveal";
import "./Projects.css";
import Lightbox from "./Lightbox";
import { API_ROUTES } from "./api"; // Imported route config

interface DBProject {
  id: number;
  name?: string;
  title?: string;
  description: string;
  image_url?: string;
  image?: string;
  images?: string[];
  technologies?: string[];
  tags?: string[];
}

export default function Projects() {
  const [projects, setProjects] = useState<DBProject[]>([])
  const [active, setActive] = useState<number | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    // Replaced localhost link with the route config variable
    fetch(API_ROUTES.projects)
      .then((res) => {
        if (!res.ok) throw new Error('Network response was not ok')
        return res.json()
      })
      .then((data) => {
        setProjects(data)
        setLoading(false)
      })
      .catch((err) => {
        console.error('Error fetching live database projects:', err)
        setLoading(false)
      })
  }, [])

  return (
    <section id="projects" className="projects-section">
      <div className="projects-header">
        <Reveal delay={0.15}>
          <>
            <p>Projects</p>
            <h2>Featured Projects</h2>
          </>
        </Reveal>
      </div>

      {loading ? (
        <p className="projects-loading">Loading projects from database...</p>
      ) : (
        <div className="projects-grid">
          {projects.map((p, index) => (
            <Reveal
              key={p.id}
              delay={index * 0.15}
              className="project-reveal-item"
            >
              <ProjectCard
                project={p}
                isActive={active === p.id}
                onToggle={() =>
                  setActive(active === p.id ? null : p.id)
                }
              />
            </Reveal>
          ))}
        </div>
      )}
    </section>
  )
}

function ProjectCard({ project: p, isActive, onToggle }: {
  project: DBProject
  isActive: boolean
  onToggle: () => void
}) {
  const displayTitle = p.name || p.title || "Untitled System";
  const displayImages =
    p.images && p.images.length > 0
      ? p.images
      : [p.image_url || p.image || ""];

  const displayTags = p.technologies || p.tags || [];
  const [currentImage, setCurrentImage] = useState(0);
  const [showGallery, setShowGallery] = useState(false);

  useEffect(() => {
    setCurrentImage(0);
  }, [isActive]);

  return (
    <>
      <article
        onClick={onToggle}
        data-active={isActive}
        className="project-card-article"
      >
      {isActive && (
        <div className="project-image-panel">
          <img
            src={displayImages[currentImage]}
            alt={displayTitle}
            onClick={(e) => {
              e.stopPropagation();
              setShowGallery(true);
            }}
          />

          <div 
            className="project-image-overlay"
            onClick={(e) => {
              e.stopPropagation();
              setShowGallery(true);
            }}
          >
            🔍 Click to enlarge
          </div>
        </div>
      )}

        {isActive && displayImages.length > 1 && (
          <div className="project-thumbnails">
            {displayImages.map((img, index) => (
              <img
                key={index}
                src={img}
                alt={`${displayTitle} thumbnail ${index}`}
                onClick={(e) => {
                  e.stopPropagation();
                  setCurrentImage(index);
                }}
                className={currentImage === index ? "active" : ""}
              />
            ))}
          </div>
        )}

        <div className="project-body">
          <div className="project-meta-row">
            <div>
              <h3>{displayTitle}</h3>
              <p>Software Development Project</p>
            </div>
            <span className="project-badge-featured">Featured Project</span>
          </div>

          <div className="project-description-panel">
            <p>{p.description}</p>
          </div>

          <div className="project-footer">
            <div className="project-tags-list">
              {displayTags.map(tag => (
                <span key={tag}>{tag}</span>
              ))}
            </div>

            {!isActive && (
              <div className="project-action-hint">
                <span className="hint-text">View Project Details</span>
                <span className="hint-arrow">→</span>
              </div>
            )}
          </div>
        </div>
      </article>

      {showGallery && (
        <Lightbox
          images={displayImages}
          current={currentImage}
          onClose={() => setShowGallery(false)}
          onNext={() =>
            setCurrentImage(
              (currentImage + 1) % displayImages.length
            )
          }
          onPrev={() =>
            setCurrentImage(
              currentImage === 0
                ? displayImages.length - 1
                : currentImage - 1
            )
          }
        />
      )}
    </>
  )
}