from app import create_app
from app.extensions import db
from app.models import User, Vehicle, MaintenanceRecord

app = create_app()

with app.app_context():
    db.create_all()
    print("Tables created.")
