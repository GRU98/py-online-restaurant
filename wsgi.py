import os

from app import app
from app.seed import ensure_admin_exists, seed_initial_menu, seed_restaurant_tables
from app.services.background import start_birthday_checker, start_discount_sender

ensure_admin_exists()
seed_initial_menu()
seed_restaurant_tables()
start_discount_sender()
start_birthday_checker()

application = app

if __name__ == "__main__":
    app.run(debug=os.getenv("FLASK_DEBUG") == "1")
