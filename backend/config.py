import os
from dotenv import load_dotenv

load_dotenv()

class Config:
    """Base configuration"""
    # Flask
    SECRET_KEY = os.getenv('JWT_SECRET_KEY', 'dev-secret-key-change-in-production')
    
    # MongoDB
    MONGODB_URI = os.getenv('MONGODB_URI', 'mongodb://localhost:27017/')
    DB_NAME = 'portfolio_buzz'
    
    # Collections
    USERS_COLLECTION = 'users'
    WATCHLIST_COLLECTION = 'watchlists'
    STOCK_MAPPINGS_COLLECTION = 'stock_mappings'
    NEWS_COLLECTION = 'company_news'  # Pre-fetched news from cron scraper
    POSITIONS_COLLECTION = 'portfolio_positions'
    NOTIFICATIONS_COLLECTION = 'notifications'
    
    # JWT
    JWT_SECRET_KEY = os.getenv('JWT_SECRET_KEY', 'dev-secret-key-change-in-production')
    JWT_ACCESS_TOKEN_EXPIRES = 86400  # 24 hours
    JWT_REFRESH_TOKEN_EXPIRES = 2592000  # 30 days
    
    # API Keys
    GROQ_API_KEY = os.getenv('GROQ_API_KEY')
    ALPHA_VANTAGE_API_KEY = os.getenv('ALPHA_VANTAGE_API_KEY')
    FINNHUB_KEY = os.getenv('FINNHUB_KEY')
    PERPLEXITY_API_KEY = os.getenv('PERPLEXITY_API_KEY')
    KITE_API_KEY = os.getenv('KITE_API_KEY', 'h12cv6ii0emzvrd9')
    KITE_API_SECRET = os.getenv('KITE_API_SECRET', 'cikd2322f45vbw7rfikwjas4e5kibt2p')
    
    # Email Configuration (for alerts)
    SMTP_SERVER = os.getenv('SMTP_SERVER')
    SMTP_PORT = int(os.getenv('SMTP_PORT')) if os.getenv('SMTP_PORT') else None
    SMTP_USERNAME = os.getenv('SMTP_USERNAME')  # For authentication (can be different from sender)
    SENDER_EMAIL = os.getenv('SENDER_EMAIL')
    SENDER_PASSWORD = os.getenv('SENDER_PASSWORD')
    
    # CORS
    CORS_ORIGINS = [
        'https://portfolio-buzz.vercel.app',
        'http://localhost:3000',
        'http://localhost:5173',
        'http://localhost:8501',
        'http://127.0.0.1:3000',
        'http://127.0.0.1:5173',
        r"^https://portfolio-buzz.*\.vercel\.app$"  # Allow Vercel preview deployments
    ]
    
    # Performance
    MAX_WORKERS = 8
    CACHE_DURATION = 3600  # 1 hour
    REQUEST_TIMEOUT = 15
    
    # Search
    SEARCH_LIMIT = 10
    FUZZY_THRESHOLD = 60


class DevelopmentConfig(Config):
    """Development configuration"""
    DEBUG = True
    TESTING = False


class ProductionConfig(Config):
    """Production configuration"""
    DEBUG = False
    TESTING = False


class TestingConfig(Config):
    """Testing configuration"""
    DEBUG = True
    TESTING = True
    DB_NAME = 'portfolio_buzz_test'


# Configuration dictionary
config = {
    'development': DevelopmentConfig,
    'production': ProductionConfig,
    'testing': TestingConfig,
    'default': DevelopmentConfig
}


def get_config(env=None):
    """Get configuration based on environment"""
    if env is None:
        env = os.getenv('FLASK_ENV', 'development')
    return config.get(env, config['default'])
