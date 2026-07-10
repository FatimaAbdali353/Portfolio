import { useState } from 'react'
import reactLogo from './assets/react.svg'
import viteLogo from './assets/vite.svg'
import heroImg from './assets/hero.png'
import './App.css'

import Nav from './assets/components/Nav'
import Hero from './assets/components/Hero'
import Contact from './assets/components/Contact'
import WorkExperience from './assets/components/WorkExperience'
import Projects from './assets/components/Projects'

function App() {
  const [count, setCount] = useState(0)

  return (
    <>
      <div style={{ background: 'var(--bg)', minHeight: '100vh' }}>
        <Nav />
        <Hero />
        <WorkExperience />
        <Projects />
        <Contact />
      </div>
    </>
  )
}

export default App
