const express = require('express');
const mysql = require('mysql2');
const cors = require('cors');
require('dotenv').config();

const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// MySQL Connection Pool
const db = mysql.createPool({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

// Test Database Connection
db.getConnection((err, connection) => {
    if (err) {
        console.error('❌ Database connection failed:', err.message);
    } else {
        console.log('✅ Connected to the MySQL database successfully!');
        connection.release();
    }
});

// Base Route Test
app.get('/', (req, res) => {
    res.send('Portfolio API Backend is running.');
});


// Get all projects with tags and multiple images mapped exactly to the frontend format
app.get('/api/projects', (req, res) => {
    const query = `
        SELECT 
            p.id, 
            p.name AS title, 
            p.description, 
            p.image_url AS image, -- Keep this as the primary feature thumbnail image
            GROUP_CONCAT(DISTINCT t.name) AS tags,
            GROUP_CONCAT(DISTINCT pi.image_url) AS images
        FROM projects p
        LEFT JOIN project_technologies pt ON p.id = pt.project_id
        LEFT JOIN technologies t ON pt.technology_id = t.id
        LEFT JOIN project_images pi ON p.id = pi.project_id -- New Join for multiple images
        GROUP BY p.id;
    `;
    
    db.query(query, (err, results) => {
        if (err) {
            console.error('Error fetching projects:', err);
            return res.status(500).json({ error: err.message });
        }
        
        // Transform the comma-separated strings into real arrays
        const formattedResults = results.map(project => ({
            ...project,
            tags: project.tags ? project.tags.split(',') : [],
            images: project.images ? project.images.split(',') : [], // New array of all project images
            // Provide clean layout constants for missing optional fields
            company: 'Full-Stack Application',
            year: 'Production',
            outcome: 'System Active',
            accent: '#7c5cfc' 
        }));
        
        res.json(formattedResults);
    });
});
// 2. Get all technologies (useful for filters later)
app.get('/api/technologies', (req, res) => {
    db.query('SELECT * FROM technologies', (err, results) => {
        if (err) {
            console.error('Error fetching technologies:', err);
            return res.status(500).json({ error: err.message });
        }
        res.json(results);
    });
});


// Get all work experience history with aggregated bullet points
app.get('/api/experience', (req, res) => {
    const query = `
        SELECT 
            e.id, 
            e.role, 
            e.company, 
            e.period, 
            e.type, 
            e.logo, 
            e.color_class AS colorClass,
            GROUP_CONCAT(b.bullet_text SEPARATOR '||') AS bullets
        FROM experience e
        LEFT JOIN experience_bullets b ON e.id = b.experience_id
        GROUP BY e.id
        ORDER BY e.id ASC;
    `;
    
    db.query(query, (err, results) => {
        if (err) {
            console.error('Error fetching experience:', err);
            return res.status(500).json({ error: err.message });
        }
        
        // Split aggregated bullet text back into clean arrays
        const formattedResults = results.map(row => ({
            ...row,
            bullets: row.bullets ? row.bullets.split('||') : []
        }));
        
        res.json(formattedResults);
    });
});



const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
    console.log(`🚀 Server is running on port ${PORT}`);
});