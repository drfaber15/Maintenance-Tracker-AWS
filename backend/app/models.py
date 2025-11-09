# backend/app/models.py
from datetime import datetime
from app.extensions import db
from werkzeug.security import generate_password_hash, check_password_hash


class User(db.Model):
    __tablename__ = 'users'

    id = db.Column(db.Integer, primary_key=True)
    email = db.Column(db.String(120), unique=True, nullable=False)
    password_hash = db.Column(db.String(256), nullable=False)

    vehicles = db.relationship(
        'Vehicle',
        backref='owner',
        lazy=True,
        cascade="all, delete-orphan"
    )

    performed_logs = db.relationship(
        'MaintenanceLog',
        backref='performed_by',
        lazy='dynamic'
    )

    def __init__(self, email, password):
        self.email = email
        self.set_password(password)

    def set_password(self, password):
        self.password_hash = generate_password_hash(password)

    def check_password(self, password):
        return check_password_hash(self.password_hash, password)

    def to_dict(self):
        return {
            "id": self.id,
            "email": self.email,
        }


class Vehicle(db.Model):
    __tablename__ = 'vehicles'

    id = db.Column(db.Integer, primary_key=True)
    make = db.Column(db.String(50), nullable=False)
    model = db.Column(db.String(50), nullable=False)
    year = db.Column(db.Integer, nullable=False)
    # current mileage for the vehicle; persisted and updatable
    current_mileage = db.Column(db.Integer, nullable=True, default=0)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)

    maintenance_records = db.relationship(
        'MaintenanceRecord',
        backref='vehicle',
        lazy=True,
        cascade="all, delete-orphan"
    )

    # history log: all completed maintenance events for this vehicle
    maintenance_logs = db.relationship(
        'MaintenanceLog',
        backref='vehicle',
        lazy=True,
        order_by='desc(MaintenanceLog.completed_at)',
        cascade="all, delete-orphan"
    )

    def to_dict(self):
        return {
            "id": self.id,
            "make": self.make,
            "model": self.model,
            "year": self.year,
            "current_mileage": self.current_mileage,
            "user_id": self.user_id,
        }


class MaintenanceRecord(db.Model):
    __tablename__ = 'maintenance_records'

    id = db.Column(db.Integer, primary_key=True)
    service_type = db.Column(db.String(100), nullable=False)
    date = db.Column(db.Date, nullable=False)
    mileage = db.Column(db.Integer, nullable=False)
    notes = db.Column(db.Text)
    vehicle_id = db.Column(db.Integer, db.ForeignKey('vehicles.id'), nullable=False)

    # interval (for scheduling/repeat maintenance)
    interval_miles = db.Column(db.Integer, nullable=True, default=0)

    # optional: if you want to mark the record itself as completed
    completed = db.Column(db.Boolean, nullable=False, default=False)
    completed_at = db.Column(db.DateTime, nullable=True, index=True)

    # optional link: if a MaintenanceRecord produced a log entry, store the id
    maintenance_log_id = db.Column(db.Integer, db.ForeignKey('maintenance_logs.id'), nullable=True)

    def to_dict(self):
        return {
            "id": self.id,
            "service_type": self.service_type,
            "date": self.date.isoformat() if self.date else None,
            "mileage": self.mileage,
            "notes": self.notes,
            "vehicle_id": self.vehicle_id,
            "interval_miles": self.interval_miles,
            "completed": self.completed,
            "completed_at": self.completed_at.isoformat() if self.completed_at else None,
            "maintenance_log_id": self.maintenance_log_id,
        }


class MaintenanceLog(db.Model):
    __tablename__ = 'maintenance_logs'

    id = db.Column(db.Integer, primary_key=True)

    # which vehicle this log belongs to
    vehicle_id = db.Column(db.Integer, db.ForeignKey('vehicles.id'), nullable=False)

    # optional link back to the original scheduled/recurring record
    maintenance_record_id = db.Column(db.Integer, db.ForeignKey('maintenance_records.id'), nullable=True)

    # who performed the maintenance (nullable if unknown)
    performed_by_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=True)

    # descriptive fields
    item_name = db.Column(db.String(255), nullable=False)
    description = db.Column(db.Text, nullable=True)

    # state at time of service
    mileage = db.Column(db.Integer, nullable=True)
    cost_cents = db.Column(db.Integer, nullable=True)

    # timestamps
    completed_at = db.Column(db.DateTime, nullable=True, index=True)
    created_at = db.Column(db.DateTime, nullable=False, default=datetime.utcnow)

    # relationship back to MaintenanceRecord (if you want to navigate both ways)
    maintenance_record = db.relationship('MaintenanceRecord', backref=db.backref('log', uselist=False), foreign_keys=[maintenance_record_id])

    def to_dict(self):
        return {
            "id": self.id,
            "vehicle_id": self.vehicle_id,
            "maintenance_record_id": self.maintenance_record_id,
            "performed_by_id": self.performed_by_id,
            "item_name": self.item_name,
            "description": self.description,
            "mileage": self.mileage,
            "cost_cents": self.cost_cents,
            "completed_at": self.completed_at.isoformat() if self.completed_at else None,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }
