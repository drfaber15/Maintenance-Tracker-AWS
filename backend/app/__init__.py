import os
import logging
from datetime import timedelta
from flask import Flask, jsonify, make_response, request
from flask_cors import CORS
from flask_jwt_extended import JWTManager
from flask_migrate import Migrate
from app.extensions import db
from dotenv import load_dotenv

def create_app():
    app = Flask(__name__, instance_relative_config=True)

    # Load environment variables
    load_dotenv()

    # ensure instance path exists
    os.makedirs(app.instance_path, exist_ok=True)

    # Configuration
    # Use DATABASE_URL from environment, fallback to SQLite
    database_url = os.environ.get('DATABASE_URL')
    if not database_url:
        db_path = os.path.join(app.instance_path, 'maintenance.db')
        database_url = f"sqlite:///{db_path}"
    
    app.config['SQLALCHEMY_DATABASE_URI'] = database_url
    app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False
    app.config['SECRET_KEY'] = os.environ.get('SECRET_KEY', 'dev-secret')
    app.config['JWT_SECRET_KEY'] = os.environ.get('JWT_SECRET_KEY', 'dev-jwt-secret')
    app.config['JWT_TOKEN_LOCATION'] = ['headers']
    app.config['JWT_HEADER_NAME'] = 'Authorization'
    app.config['JWT_HEADER_TYPE'] = 'Bearer'
    app.config['JWT_ACCESS_TOKEN_EXPIRES'] = timedelta(hours=1)

    # CORS configuration
    # Get frontend URL from environment, with fallback for development
    frontend_url = os.environ.get('FRONTEND_URL', 'http://localhost:3000')
    cors_origins = [frontend_url]
    
    # In production, you might want to add multiple allowed origins
    additional_origins = os.environ.get('ADDITIONAL_CORS_ORIGINS', '').split(',')
    cors_origins.extend([origin.strip() for origin in additional_origins if origin.strip()])

    # Expand resources to include maintenance and vehicles endpoints used by frontend
    CORS(
        app,
        resources={
            r"/api/*": {"origins": cors_origins},
            r"/maintenance/*": {"origins": cors_origins},
            r"/vehicles*": {"origins": cors_origins},
            r"/me": {"origins": cors_origins},
            r"/": {"origins": cors_origins},
        },
        supports_credentials=True,
        expose_headers=["Content-Type", "Authorization"],
        allow_headers=["Content-Type", "Authorization", "X-Requested-With"],
        methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"]
    )

    # Ensure OPTIONS preflight gets a valid response (safety net)
    @app.after_request
    def add_cors_headers(response):
        origin = request.headers.get("Origin")
        if origin and origin in cors_origins:
            response.headers["Access-Control-Allow-Origin"] = origin
            response.headers["Vary"] = "Origin"
            response.headers["Access-Control-Allow-Credentials"] = "true"
            response.headers["Access-Control-Allow-Headers"] = "Content-Type, Authorization, X-Requested-With"
            response.headers["Access-Control-Allow-Methods"] = "GET, POST, PUT, PATCH, DELETE, OPTIONS"
        return response

    # If an OPTIONS request wasn't handled by flask-cors for some reason, return a minimal 204
    @app.route("/<path:path>", methods=["OPTIONS"])
    def handle_options(path):
        # Only respond to OPTIONS for the paths we expect in development
        origin = request.headers.get("Origin")
        if not (origin and origin in cors_origins):
            return make_response("", 204)

        # Only return preflight headers for API-like paths
        if not (path.startswith("api/") or path.startswith("maintenance/") or path.startswith("vehicles") or path == "" or path == "me"):
            return make_response("", 204)

        resp = make_response("", 204)
        resp.headers["Access-Control-Allow-Origin"] = origin
        resp.headers["Vary"] = "Origin"
        resp.headers["Access-Control-Allow-Credentials"] = "true"
        resp.headers["Access-Control-Allow-Headers"] = "Content-Type, Authorization, X-Requested-With"
        resp.headers["Access-Control-Allow-Methods"] = "GET, POST, PUT, PATCH, DELETE, OPTIONS"
        resp.headers["Access-Control-Max-Age"] = "3600"
        return resp

    # Logging
    logging.basicConfig(level=logging.INFO)
    logger = logging.getLogger(__name__)

    # Extensions
    db.init_app(app)
    jwt = JWTManager(app)
    migrate = Migrate(app, db)

    # JWT Error Handlers
    @jwt.unauthorized_loader
    def handle_missing_token(reason):
        logger.warning("JWT missing or invalid: %s", reason)
        return jsonify({'error': 'Missing or invalid token'}), 401

    @jwt.invalid_token_loader
    def handle_invalid_token(reason):
        logger.warning("JWT invalid: %s", reason)
        return jsonify({'error': 'Invalid token'}), 401

    @jwt.expired_token_loader
    def handle_expired_token(jwt_header, jwt_payload):
        logger.info("JWT expired")
        return jsonify({'error': 'Token expired'}), 401

    @jwt.revoked_token_loader
    def handle_revoked_token(jwt_header, jwt_payload):
        logger.warning("JWT revoked")
        return jsonify({'error': 'Token has been revoked'}), 401

    # Optional: blocklist checker (implement is_token_revoked)
    @jwt.token_in_blocklist_loader
    def check_if_token_revoked(jwt_header, jwt_payload):
        jti = jwt_payload.get('jti')
        if not jti:
            return False
        # Replace the next line with your real revocation lookup (DB or cache)
        return False  # is_token_revoked(jti)

    # Import models after db.init_app to reduce circular import risk
    from app.models import User, Vehicle, MaintenanceRecord

    # Optional: user lookup loader (returns User or None)
    @jwt.user_lookup_loader
    def user_lookup_callback(_jwt_header, jwt_data):
        identity = jwt_data.get("sub")
        if identity is None:
            return None
        try:
            return User.query.get(identity)
        except Exception:
            return None

    # Routes / Blueprints
    from app.routes import main
    app.register_blueprint(main)

    # --- TEMP DEBUG: print registered routes and methods ---
    with app.app_context():
        print("=== Registered routes ===")
        for rule in sorted(app.url_map.iter_rules(), key=lambda r: r.rule):
            print(rule.rule, sorted(rule.methods))
        print("=========================")
    # --- end TEMP DEBUG ---

    return app
