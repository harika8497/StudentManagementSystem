🎓 Student Management System(SMS PORTAL)

A simple and efficient Student Management System built to manage student data, attendance, and leave requests with role-based login.

---

🚀 Features

- 🔐 Admin & Student Login System
- 👨‍🎓 Add and Manage Students
- 📊 Attendance Tracking
- 📝 Leave Request Management
- 🗄️ MySQL Database Integration
- 🎨 Clean and Simple UI

---

🛠️ Tech Stack

- Frontend: HTML, CSS, JavaScript
- Backend: Node.js
- Database: MySQL

---

⚙️ How It Works

- Admin logs in and adds students
- When a student is added:
  - A user account is automatically created
  - Username = Roll Number (lowercase)
  - Password = Roll Number (lowercase)
- Students can log in and access their features

---

🧑‍💻 Default Login Credentials

Admin Login

- Username: admin
- Password: admin123

Student Login

- Username: roll number (lowercase)
- Password: roll number (lowercase)

---

📂 Project Structure

StudentManagementSystem/
│── server.js
│── package.json
│── sms_query.sql
│── /public (frontend files)

---

▶️ How to Run the Project

1. Install dependencies
   
   npm install

2. Setup database
   
   - Open MySQL
   - Run "sms_query.sql"

3. Start the server
   
   node server.js

4. Open browser
   
   http://localhost:3000

---

🐞 Known Issues

- Duplicate admin entry error may occur if admin already exists
- Ensure database is properly initialized before login

---

🔮 Future Improvements

- Password encryption (bcrypt)
- Role-based dashboard enhancements
- Mobile responsive UI
- API integration

---

📌 Conclusion

This project demonstrates a basic full-stack implementation using Node.js and MySQL with authentication and CRUD operations.

---

🙌 Author

Harika

---
