import mysql.connector
from flask import Flask, jsonify, request
from flask_login import LoginManager
from flask_wtf.csrf import CSRFError, CSRFProtect
from werkzeug.exceptions import HTTPException

from config import Config
from database import db_connection
from routes.validation import InputError


def create_app() -> Flask:
    if not Config.SECRET_KEY or Config.SECRET_KEY == "generate-a-local-secret-key":
        raise RuntimeError(
            "Set a private SECRET_KEY in your local .env file before starting Flask."
        )

    app = Flask(__name__)
    app.config.from_object(Config)
    csrf = CSRFProtect()
    csrf.init_app(app)

    login_manager = LoginManager()
    login_manager.init_app(app)

    from routes.auth import Admin, auth_bp
    from routes.academics import academics_bp
    from routes.courses import courses_bp
    from routes.dashboard import dashboard_bp
    from routes.enrollments import enrollments_bp
    from routes.reports import reports_bp
    from routes.students import students_bp

    @login_manager.user_loader
    def load_admin(admin_id: str):
        if not admin_id.isdigit():
            return None
        with db_connection() as connection:
            with connection.cursor(dictionary=True) as cursor:
                cursor.execute(
                    "SELECT id, full_name, email, is_active FROM admins WHERE id = %s",
                    (admin_id,),
                )
                row = cursor.fetchone()
        return Admin.from_row(row) if row else None

    @login_manager.unauthorized_handler
    def unauthorized():
        return jsonify(error="Authentication required."), 401

    @app.get("/")
    def index():
        return jsonify(service="student-management-api", status="ok")

    @app.get("/api/health")
    def health():
        return jsonify(status="ok")

    @app.get("/api/health/database")
    def database_health():
        try:
            with db_connection() as connection:
                with connection.cursor() as cursor:
                    cursor.execute("SELECT 1")
                    cursor.fetchone()
            return jsonify(status="ok", database="connected")
        except mysql.connector.Error:
            app.logger.exception("MySQL database health check failed")
            return (
                jsonify(
                    status="error",
                    message="Database connection failed. Check local MySQL settings.",
                ),
                503,
            )

    @app.errorhandler(CSRFError)
    def csrf_error(error: CSRFError):
        return jsonify(error=error.description), 400

    @app.errorhandler(InputError)
    def input_error(error: InputError):
        return jsonify(error=str(error)), error.status_code

    @app.errorhandler(HTTPException)
    def http_error(error: HTTPException):
        if request.path.startswith("/api/"):
            return jsonify(error=error.description), error.code
        return error

    @app.errorhandler(mysql.connector.Error)
    def database_error(error: mysql.connector.Error):
        app.logger.exception("Database operation failed")
        if error.errno in {1045, 1049, 2002, 2003, 2013}:
            return (
                jsonify(
                    error="Database connection failed. Check local MySQL settings."
                ),
                503,
            )
        return jsonify(error="Database operation failed."), 500

    app.register_blueprint(auth_bp)
    app.register_blueprint(dashboard_bp)
    app.register_blueprint(students_bp)
    app.register_blueprint(courses_bp)
    app.register_blueprint(enrollments_bp)
    app.register_blueprint(academics_bp)
    app.register_blueprint(reports_bp)
    return app


app = create_app()


if __name__ == "__main__":
    app.run(debug=app.config["DEBUG"])
