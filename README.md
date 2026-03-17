<div align="center">
  <img src="src/static/logo.jpg" alt="Logo" width="150" height="150">
  
  # Sports Team Evaluation System
  
  **A full-stack, enterprise-grade evaluation and performance tracking system designed specifically for managing sports broadcasting talent.**
  
  [![Python](https://img.shields.io/badge/Python-3.9+-blue.svg)](https://www.python.org/)
  [![Flask](https://img.shields.io/badge/Flask-2.3+-green.svg)](https://flask.palletsprojects.com/)
  [![SQLite](https://img.shields.io/badge/SQLite-Database-blue.svg)](https://www.sqlite.org/)
  [![JavaScript](https://img.shields.io/badge/JavaScript-ES6+-yellow.svg)](https://developer.mozilla.org/en-US/docs/Web/JavaScript)
  [![Frontend](https://img.shields.io/badge/Frontend-Vanilla--CSS/JS-orange.svg)]()
</div>

---

## 🎯 The Problem
Managing and evaluating a large roster of on-air talent (narrators, commentators, reporters) across different sports properties is complex. Keeping track of performance trends, specific events, and qualitative feedback requires a structured, scalable approach that standard spreadsheets cannot provide.

## 💡 The Solution
This project is an **end-to-end web application** that provides a sleek, intuitive, and secure environment for coordinators to evaluate their team. It features granular criteria scoring, narrative dossiers, and comprehensive administrative dashboards for data visualization and ranking. 

Built with scalability in mind, it handles role-specific criteria dynamically, allowing for tailored evaluation of distinct professional roles.

## ✨ Key Features
- **Dynamic Evaluation Forms:** Intelligent UI that adapts based on the selected employee's role, dynamically shifting evaluation criteria and available options.
- **Dossier & History Tracking:** qualitative logging of "Strengths" and "Areas for Development" tied to specific events (e.g., specific football matches, tournaments).
- **Admin Dashboard & Analytics:** Comprehensive overview with real-time rankings, performance trends, and aggregated data visualization for management.
- **Role-Based Access Control (RBAC):** Distinct access levels. Standard users see only their assigned mentees, while "Super Viewers" access full organizational data.
- **Modern, Responsive UI:** A highly polished, custom-built frontend (Vanilla CSS & JS) prioritizing user experience, micro-animations, and data readability.
- **Automated Sync Scripts:** Built-in Python scripts to synchronize the SQLite database.

## 🛠️ Technology Stack
### Backend
- **Python / Flask:** Lightweight, highly performant RESTful API layer.
- **SQLAlchemy:** ORM for robust database interactions, structured models, and complex queries.
- **SQLite:** Efficient, file-based relational database (easily migratable to PostgreSQL/MySQL).

### Frontend
- **Vanilla JavaScript (ES6+):** Async/await fetch API integration, dynamic DOM manipulation, and state management.
- **Vanilla CSS3:** Custom, responsive design system utilizing CSS Grid/Flexbox, variables, and modern visual elements (glassmorphism, subtle animations).
- **HTML5:** Semantic architecture.

## 🏗️ Architecture & Database Structure
The system is built on a modular MVC-inspired approach.
- **`Funcionario` (Employee):** Core entity representing the talent.
- **`CriterioAvaliacao` (Criteria):** The dimensions upon which talent is evaluated (e.g., Communication, Repertoire, Precision).
- **`Avaliacao` (Evaluation):** The aggregated score instance.
- **`Dossie` (Dossier):** Individual feedback records related to specific broadcasts.

## 🚀 Getting Started

### Prerequisites
- Python 3.9 or higher
- pip (Python package installer)

### Installation
1. Clone the repository:
   ```bash
   git clone https://github.com/kayegomes/sports-team-evaluation-system.git
   cd sports-team-evaluation-system
   ```

2. Create and activate a Virtual Environment (Optional but recommended):
   ```bash
   python -m venv venv
   source venv/bin/activate  # On Windows: venv\Scripts\activate
   ```

3. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```

4. Run the sync script to populate initial dummy data (Optional):
   ```bash
   python scripts/sync_employees.py
   ```

5. Start the Flask application:
   ```bash
   python src/main.py
   ```

6. Open your browser and navigate to:
   - User Portal: `http://localhost:5002/`
   - Admin Panel: `http://localhost:5002/admin.html`

*Note: Use `admin1@empresa.com` (as configured in the dummy data) to test the application.*

## 👨‍💻 About The Developer
This project was developed to showcase full-stack development capabilities, focusing on building scalable backend architectures mapped to intuitive, user-centric frontends. It demonstrates proficiency in API design, database modeling, authentication concepts, and modern UI/UX implementation without relying on heavy frontend frameworks.
