#!/bin/bash

# Quick Setup Script for Local PostgreSQL Development

echo "🚀 Setting up Maintenance Tracker with PostgreSQL..."

# Check if PostgreSQL is installed
if ! command -v psql &> /dev/null
then
    echo "❌ PostgreSQL is not installed."
    echo "Install it with: brew install postgresql@14"
    exit 1
fi

echo "✅ PostgreSQL found"

# Database configuration
DB_NAME="maintenance_tracker"
DB_USER="maintenance_user"
DB_PASSWORD="dev_password_123"

echo "📦 Creating database and user..."

# Create database and user
psql postgres << EOF
-- Drop existing database if it exists
DROP DATABASE IF EXISTS $DB_NAME;
DROP USER IF EXISTS $DB_USER;

-- Create new database and user
CREATE DATABASE $DB_NAME;
CREATE USER $DB_USER WITH PASSWORD '$DB_PASSWORD';
GRANT ALL PRIVILEGES ON DATABASE $DB_NAME TO $DB_USER;

-- For PostgreSQL 15+, grant schema privileges
\c $DB_NAME
GRANT ALL ON SCHEMA public TO $DB_USER;
EOF

if [ $? -eq 0 ]; then
    echo "✅ Database created successfully"
else
    echo "❌ Error creating database"
    exit 1
fi

# Update .env file
echo "📝 Updating .env file..."
cat > .env << EOF
# Database Configuration
DATABASE_URL=postgresql://$DB_USER:$DB_PASSWORD@localhost:5432/$DB_NAME

# Flask Configuration
FLASK_ENV=development
FLASK_DEBUG=True
SECRET_KEY=dev-secret-key-change-in-production
JWT_SECRET_KEY=dev-jwt-secret-change-in-production

# CORS Configuration
FRONTEND_URL=http://localhost:3000
EOF

echo "✅ .env file updated"

# Install Python dependencies
echo "📦 Installing Python dependencies..."
pip install -r requirements.txt

if [ $? -eq 0 ]; then
    echo "✅ Dependencies installed"
else
    echo "❌ Error installing dependencies"
    exit 1
fi

# Run database migrations
echo "🔄 Running database migrations..."
if [ -f "init_db.py" ]; then
    python init_db.py
    echo "✅ Database initialized"
else
    echo "⚠️  init_db.py not found, skipping initialization"
fi

echo ""
echo "🎉 Setup complete!"
echo ""
echo "Your database connection string is:"
echo "postgresql://$DB_USER:$DB_PASSWORD@localhost:5432/$DB_NAME"
echo ""
echo "To start the backend server, run:"
echo "  python run.py"
echo ""
echo "To connect to the database, run:"
echo "  psql postgresql://$DB_USER:$DB_PASSWORD@localhost:5432/$DB_NAME"
