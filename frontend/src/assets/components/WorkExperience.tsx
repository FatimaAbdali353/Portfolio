import { useState, useEffect } from 'react'
import Reveal from "./animations/Reveal";
import "./WorkExperience.css"; 
import { API_ROUTES } from "./api"; // Imported route config

interface DBJob {
  id: number;
  role: string;
  company: string;
  period: string;
  type: string;
  logo: string;
  color_class?: string;
  colorClass?: string;  
  color?: string;       
  bullets: string[];
}

export default function WorkExperience() {
  const [jobs, setJobs] = useState<DBJob[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    // Replaced localhost link with the route config variable
    fetch(API_ROUTES.experience)
      .then((res) => {
        if (!res.ok) throw new Error('Network response failure')
        return res.json()
      })
      .then((data) => {
        setJobs(data)
        setLoading(false)
      })
      .catch((err) => {
        console.error('Error loading database experience records:', err)
        setLoading(false)
      })
  }, [])

  return (
    <section id="work" className="work-section">
      <div className="work-header">
        <Reveal delay={0.15}>
          <>
            <p>Experience</p>
            <h2>Experience & Leadership</h2>
          </>
        </Reveal>
      </div>

      {loading ? (
        <p className="work-loading">Loading experience...</p>
      ) : (
        <div className="timeline-container">
          <div className="timeline-track" />

          <div className="job-list">
            {jobs.map((job, i) => (
              <Reveal key={job.id} delay={0.2 + i * 0.15}>
                <JobCard job={job} index={i} />
              </Reveal>
            ))}
          </div>
        </div>
      )}
    </section>
  )
}

function JobCard({ job, index }: { job: DBJob; index: number }) {
  const activeColor = job.color || (job.role.includes('Intern') ? '#7c5cfc' : job.role.includes('Pass') ? '#22d3ee' : '#f59e0b');

  return (
    <div
      className="job-card-row"
      style={{ animationDelay: `${index * 0.08}s` }}
    >
      <div className="job-logo-wrapper">
        <div 
          className="job-logo-box"
          style={{
            background: `${activeColor}18`,
            border: `1px solid ${activeColor}44`,
            color: activeColor
          }}
        >
          {job.logo}
        </div>
      </div>

      <div>
        <div className="job-meta-row">
          <div>
            <h3 className="job-title">{job.role}</h3>
            <p className="job-company">{job.company}</p>
          </div>
          <div className="job-badge-group">
            <span 
              className="job-badge-type"
              style={{
                color: activeColor,
                background: `${activeColor}18`,
                border: `1px solid ${activeColor}30`
              }}
            >
              {job.type}
            </span>
            <span className="job-period-text">{job.period}</span>
          </div>
        </div>

        <ul className="job-bullets-list">
          {job.bullets && job.bullets.map((b, i) => (
            <li key={i}>
              <span className="bullet-marker">▸</span>
              {b}
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}