web: FLASK_ENV=production FLASK_DEBUG=0 gunicorn --chdir backend --bind 0.0.0.0:$PORT --workers 1 --threads 4 --timeout 30 app:app

