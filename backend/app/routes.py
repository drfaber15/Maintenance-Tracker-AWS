from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity, verify_jwt_in_request, create_access_token
from app.extensions import db
from app.models import MaintenanceLog, MaintenanceRecord, Vehicle, User
from datetime import datetime, date as date_cls

main = Blueprint("main", __name__)

@main.route('/maintenance/<int:record_id>', methods=['PUT', 'DELETE', 'OPTIONS'])
def maintenance_record(record_id):
    # OPTIONS preflight support (flask-cors normally handles this; include for explicit route)
    if request.method == 'OPTIONS':
        return ('', 204)

    # Require JWT for mutating actions
    try:
        verify_jwt_in_request()
        user_id = get_jwt_identity()
    except Exception:
        return jsonify({'error': 'Missing or invalid token'}), 401

    if request.method == 'DELETE':
        # Delete maintenance record
        record = MaintenanceRecord.query.get(record_id)
        if not record:
            return jsonify({'error': 'Record not found'}), 404

        vehicle = Vehicle.query.filter_by(id=record.vehicle_id, user_id=user_id).first()
        if not vehicle:
            return jsonify({'error': 'Unauthorized to delete this record'}), 403

        db.session.delete(record)
        db.session.commit()
        return jsonify({'message': 'Maintenance record deleted'}), 200

    # PUT — update / mark complete
    data = request.get_json() or {}
    record = MaintenanceRecord.query.get(record_id)
    if not record:
        return jsonify({'error': 'Record not found'}), 404

    vehicle = Vehicle.query.filter_by(id=record.vehicle_id, user_id=user_id).first()
    if not vehicle:
        return jsonify({'error': 'Unauthorized to edit this record'}), 403

    will_create_log = False

    # mileage
    if 'mileage' in data and data.get('mileage') is not None:
        try:
            record.mileage = int(data.get('mileage'))
            will_create_log = True
        except (TypeError, ValueError):
            pass

    # date
    if 'date' in data and data.get('date'):
        try:
            record.date = date_cls.fromisoformat(data.get('date'))
            will_create_log = True
        except Exception:
            pass

    # interval_miles and notes
    if 'interval_miles' in data:
        try:
            record.interval_miles = int(data.get('interval_miles')) if data.get('interval_miles') is not None else None
        except (TypeError, ValueError):
            pass

    if 'notes' in data:
        record.notes = data.get('notes')

    # Ensure we create a log when marking a record complete even if the client didn't send mileage/date
    if not will_create_log and not getattr(record, 'completed', False):
        will_create_log = True

    created_log = None
    if will_create_log:
        try:
            completed_ts = datetime.utcnow()
            log_mileage = getattr(record, 'mileage', None)
            log_date = None
            if 'date' in data and data.get('date'):
                try:
                    log_date = date_cls.fromisoformat(data.get('date'))
                except Exception:
                    log_date = None

            # Ensure a non-null item_name (DB requires item_name NOT NULL)
            item_name_val = getattr(record, 'service_type', None) or (record.notes.splitlines()[0] if getattr(record, 'notes', None) else 'Maintenance')

            # Create MaintenanceLog (only set attributes the model supports)
            created_log = MaintenanceLog(
                vehicle_id=record.vehicle_id,
                maintenance_record_id=record.id,
                item_name=item_name_val,
                description=record.notes or '',
                mileage=log_mileage,
                completed_at=completed_ts
            )

            # If the model defines completed_date, set it dynamically
            if hasattr(MaintenanceLog, 'completed_date') and log_date is not None:
                try:
                    setattr(created_log, 'completed_date', log_date)
                except Exception:
                    pass

            db.session.add(created_log)
            # make created_log.id available before commit
            db.session.flush()

            record.completed = True
            record.completed_at = completed_ts
        except Exception as e:
            # rollback the failed transaction so future commits work cleanly
            try:
                db.session.rollback()
            except Exception:
                pass
            print(f"❗ Failed to create MaintenanceLog for record {record_id}: {e}")

    db.session.commit()

    # Refresh created_log after commit so DB-populated fields are available
    if created_log:
        try:
            db.session.refresh(created_log)
        except Exception:
            pass

    response = {
        'message': 'Maintenance record updated',
        'record': {
            'id': record.id,
            'vehicle_id': record.vehicle_id,
            'service_type': getattr(record, 'service_type', None),
            'date': record.date.isoformat() if getattr(record, 'date', None) else None,
            'mileage': getattr(record, 'mileage', None),
            'notes': getattr(record, 'notes', None),
            'interval_miles': getattr(record, 'interval_miles', None),
            'completed': getattr(record, 'completed', False),
            'completed_at': record.completed_at.isoformat() if getattr(record, 'completed_at', None) else None
        }
    }

    if created_log:
        response['created_log'] = {
            'id': created_log.id,
            'vehicle_id': created_log.vehicle_id,
            'maintenance_record_id': created_log.maintenance_record_id,
            'description': created_log.description if hasattr(created_log, 'description') else None,
            'mileage': getattr(created_log, 'mileage', None),
            'completed_at': created_log.completed_at.isoformat() if getattr(created_log, 'completed_at', None) else None,
            'item_name': getattr(created_log, 'item_name', None)
        }

    return jsonify(response), 200


@main.route("/api/vehicles/<int:vehicle_id>/maintenance_history", methods=["GET"])
@jwt_required()
def get_vehicle_maintenance_history(vehicle_id):
    current_user_id = get_jwt_identity()
    vehicle = Vehicle.query.get_or_404(vehicle_id)
    # Optional ownership check:
    # if vehicle.user_id != current_user_id: return jsonify({"error":"Forbidden"}), 403

    logs = MaintenanceLog.query.filter_by(vehicle_id=vehicle_id).order_by(
        MaintenanceLog.completed_at.desc().nulls_last(),
        MaintenanceLog.created_at.desc()
    ).all()

    records = []
    for log in logs:
        records.append({
            "id": log.id,
            "vehicle_id": getattr(log, "vehicle_id", None),
            "maintenance_record_id": getattr(log, "maintenance_record_id", None),
            "mileage": getattr(log, "mileage", None),
            "description": getattr(log, "description", getattr(log, "notes", None)),
            "created_at": log.created_at.isoformat() if getattr(log, "created_at", None) else None,
            "completed_at": log.completed_at.isoformat() if getattr(log, "completed_at", None) else None,
            "cost": getattr(log, "cost", None),
            "item_name": getattr(log, "item_name", None),
        })
    return jsonify({"vehicle_id": vehicle_id, "logs": records}), 200


@main.route("/api/maintenance_logs/<int:log_id>/complete", methods=["POST"])
@jwt_required()
def complete_maintenance_log(log_id):
    current_user_id = get_jwt_identity()
    log = MaintenanceLog.query.get_or_404(log_id)

    # Optional permission check:
    # if log.vehicle.user_id != current_user_id: return jsonify({"error":"Forbidden"}), 403

    log.completed_at = datetime.utcnow()
    db.session.add(log)

    if log.maintenance_record_id:
        rec = MaintenanceRecord.query.get(log.maintenance_record_id)
        if rec:
            rec.completed = True
            rec.completed_at = log.completed_at
            db.session.add(rec)

    db.session.commit()
    db.session.refresh(log)

    log_dict = {
        "id": log.id,
        "vehicle_id": getattr(log, "vehicle_id", None),
        "maintenance_record_id": getattr(log, "maintenance_record_id", None),
        "mileage": getattr(log, "mileage", None),
        "description": getattr(log, "description", getattr(log, "notes", None)),
        "created_at": log.created_at.isoformat() if getattr(log, "created_at", None) else None,
        "completed_at": log.completed_at.isoformat() if getattr(log, "completed_at", None) else None,
    }

    return jsonify({"status": "ok", "log": log_dict}), 200


# Root route for sanity check
@main.route('/', methods=['GET'])
def index():
    return jsonify({'message': 'Welcome to the Maintenance Tracker API'})


@main.route('/_debug_db_uri', methods=['GET'])
def _debug_db_uri():
    try:
        from flask import current_app
        return {'db_uri': current_app.config.get('SQLALCHEMY_DATABASE_URI')}
    except Exception as e:
        return {'error': str(e)}, 500


# Authenticated user info
@main.route('/me', methods=['GET'])
def get_current_user():
    try:
        verify_jwt_in_request()
        user_id = get_jwt_identity()
        if not user_id:
            raise ValueError("JWT identity missing")
        user = User.query.get(user_id)
        return jsonify({'email': user.email})
    except Exception as e:
        print(f"🚨 JWT error in /me: {e.__class__.__name__}: {e}")
        return jsonify({'error': 'Invalid or missing token'}), 422


# Create a new vehicle
@main.route('/vehicles', methods=['POST'])
def add_vehicle():
    try:
        verify_jwt_in_request()
        user_id = get_jwt_identity()
        if not user_id:
            raise ValueError("JWT identity missing")

        data = request.get_json()
        if not data or not all(k in data for k in ('make', 'model', 'year')):
            return jsonify({'error': 'Missing vehicle data'}), 400

        current_mileage = int(data.get('current_mileage') or 0)

        new_vehicle = Vehicle(
            make=data['make'],
            model=data['model'],
            year=data['year'],
            current_mileage=current_mileage,
            user_id=user_id
        )

        db.session.add(new_vehicle)
        db.session.commit()

        return jsonify({
            'id': new_vehicle.id,
            'make': new_vehicle.make,
            'model': new_vehicle.model,
            'year': new_vehicle.year,
            'current_mileage': new_vehicle.current_mileage,
            'user_id': new_vehicle.user_id
        }), 201

    except Exception as e:
        print(f"🚨 Error in /vehicles POST: {e}")
        return jsonify({'error': 'Invalid or missing token'}), 401


# Create a maintenance record
@main.route('/maintenance', methods=['POST'])
def add_maintenance_record():
    try:
        verify_jwt_in_request()
        user_id = get_jwt_identity()

        data = request.get_json()
        required_fields = ['vehicle_id', 'service_type', 'date', 'mileage']
        if not data or not all(field in data for field in required_fields):
            return jsonify({'error': 'Missing required fields'}), 400

        vehicle = Vehicle.query.filter_by(id=data['vehicle_id'], user_id=user_id).first()
        if not vehicle:
            return jsonify({'error': 'Vehicle not found or unauthorized'}), 404

        try:
            parsed_date = date_cls.fromisoformat(data.get('date')) if data.get('date') else date_cls.today()
        except Exception:
            parsed_date = date_cls.today()

        try:
            mileage_val = int(data.get('mileage'))
        except (TypeError, ValueError):
            return jsonify({'error': 'Invalid mileage value'}), 400

        interval_val = None
        if 'interval_miles' in data and data.get('interval_miles') is not None:
            try:
                interval_val = int(data.get('interval_miles'))
            except (TypeError, ValueError):
                interval_val = None

        print('POST payload:', data)
        print('parsed interval_miles:', interval_val)
        print('creating record:', {
            'vehicle_id': data['vehicle_id'],
            'service_type': data['service_type'],
            'date': parsed_date,
            'mileage': mileage_val,
            'interval_miles': interval_val
        })

        new_record = MaintenanceRecord(
            vehicle_id=data['vehicle_id'],
            service_type=data['service_type'],
            date=parsed_date,
            mileage=mileage_val,
            notes=data.get('notes', ''),
            interval_miles=interval_val
        )

        db.session.add(new_record)
        db.session.commit()

        return jsonify({'message': 'Maintenance record added', 'id': new_record.id}), 201

    except Exception as e:
        print(f"🚨 Error in /maintenance POST: {e}")
        return jsonify({'error': 'Failed to add maintenance record'}), 500


# Get maintenance records for a vehicle
@main.route('/maintenance/vehicle/<int:vehicle_id>', methods=['GET'])
def get_maintenance_records(vehicle_id):
    try:
        verify_jwt_in_request()
        user_id = get_jwt_identity()

        vehicle = Vehicle.query.filter_by(id=vehicle_id, user_id=user_id).first()
        if not vehicle:
            return jsonify({'error': 'Vehicle not found or unauthorized'}), 404

        records = MaintenanceRecord.query.filter_by(vehicle_id=vehicle_id).all()
        return jsonify([
            {
                'id': r.id,
                'service_type': r.service_type,
                'date': r.date.isoformat() if hasattr(r, 'date') and r.date is not None else None,
                'mileage': r.mileage,
                'notes': r.notes,
                'interval_miles': getattr(r, 'interval_miles', None)
            } for r in records
        ]), 200

    except Exception as e:
        print(f"🚨 Error in /maintenance GET: {e}")
        return jsonify({'error': 'Failed to fetch maintenance records'}), 500


# Vehicles endpoints (list and single)
@main.route('/vehicles', methods=['GET'])
@main.route('/api/vehicles', methods=['GET'])
def get_vehicles():
    verify_jwt_in_request()
    user_id = get_jwt_identity()
    vehicles = Vehicle.query.filter_by(user_id=user_id).all()
    return jsonify([
        {
            'id': v.id,
            'make': v.make,
            'model': v.model,
            'year': v.year,
            'current_mileage': v.current_mileage if hasattr(v, 'current_mileage') and v.current_mileage is not None else 0
        } for v in vehicles
    ])


@main.route('/vehicles/<int:vehicle_id>', methods=['GET'])
def get_vehicle(vehicle_id):
    verify_jwt_in_request()
    user_id = get_jwt_identity()
    vehicle = Vehicle.query.filter_by(id=vehicle_id, user_id=user_id).first()
    if not vehicle:
        return jsonify({'error': 'Vehicle not found'}), 404

    return jsonify({
        'id': vehicle.id,
        'make': vehicle.make,
        'model': vehicle.model,
        'year': vehicle.year,
        'current_mileage': vehicle.current_mileage if hasattr(vehicle, 'current_mileage') else None
    })


@main.route('/vehicles/<int:vehicle_id>', methods=['PUT'])
def update_vehicle(vehicle_id):
    verify_jwt_in_request()
    user_id = get_jwt_identity()
    vehicle = Vehicle.query.filter_by(id=vehicle_id, user_id=user_id).first()
    if not vehicle:
        return jsonify({'error': 'Vehicle not found'}), 404

    data = request.get_json()
    if not data:
        return jsonify({'error': 'No update data provided'}), 400

    vehicle.make = data.get('make', vehicle.make)
    vehicle.model = data.get('model', vehicle.model)
    vehicle.year = data.get('year', vehicle.year)
    if 'current_mileage' in data:
        try:
            vehicle.current_mileage = int(data.get('current_mileage') or 0)
        except ValueError:
            pass
    db.session.commit()
    return jsonify({'message': 'Vehicle updated successfully'})


@main.route('/vehicles/<int:vehicle_id>', methods=['DELETE'])
def delete_vehicle(vehicle_id):
    verify_jwt_in_request()
    user_id = get_jwt_identity()
    vehicle = Vehicle.query.filter_by(id=vehicle_id, user_id=user_id).first()
    if not vehicle:
        return jsonify({'error': 'Vehicle not found'}), 404

    db.session.delete(vehicle)
    db.session.commit()
    return jsonify({'message': 'Vehicle deleted successfully'})


# Register / Login
@main.route('/register', methods=['POST'])
def register():
    data = request.get_json()
    if not data or not all(k in data for k in ('email', 'password')):
        return jsonify({'error': 'Missing email or password'}), 400

    if User.query.filter_by(email=data['email']).first():
        return jsonify({'error': 'Email already registered'}), 409

    new_user = User(email=data['email'], password=data['password'])
    db.session.add(new_user)
    db.session.commit()
    return jsonify({'message': 'User registered successfully'}), 201


@main.route('/login', methods=['POST'])
def login():
    try:
        data = request.get_json()
        user = User.query.filter_by(email=data['email']).first()
        if not user or not user.check_password(data['password']):
            return jsonify({'error': 'Invalid credentials'}), 401

        access_token = create_access_token(identity=str(user.id))
        return jsonify({'access_token': access_token}), 200

    except Exception as e:
        print(f"🚨 Login error: {e}")
        return jsonify({'error': 'Internal server error'}), 500
