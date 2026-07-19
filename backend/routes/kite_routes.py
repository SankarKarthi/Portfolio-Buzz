from flask import Blueprint, request, jsonify
from kiteconnect import KiteConnect
from config import get_config
from utils.db import get_positions_collection, Database
import uuid
from datetime import datetime

kite_bp = Blueprint('kite', __name__, url_prefix='/api/<string:user_email>/kite')
config = get_config()

# Helper to get kite_connections collection
def get_kite_connections_collection():
    return Database.get_collection('kite_connections')

# Helper to get mf_positions collection
def get_mf_positions_collection():
    return Database.get_collection('mf_positions')

@kite_bp.route('/credentials', methods=['POST'])
def save_credentials(user_email):
    try:
        data = request.json or {}
        api_key = data.get('api_key')
        api_secret = data.get('api_secret')
        
        if not api_key or not api_secret:
            return jsonify({"success": False, "message": "API Key and API Secret are required"}), 400
            
        connections_col = get_kite_connections_collection()
        
        # Save custom credentials
        connections_col.update_one(
            {"user_email": user_email.lower()},
            {
                "$set": {
                    "user_email": user_email.lower(),
                    "api_key": api_key,
                    "api_secret": api_secret,
                    "updated_at": datetime.utcnow().isoformat()
                }
            },
            upsert=True
        )
        
        # Build the Zerodha login redirect URL
        kite = KiteConnect(api_key=api_key)
        login_url = kite.login_url()
        
        return jsonify({
            "success": True, 
            "message": "Zerodha Kite credentials configured",
            "login_url": login_url
        })
    except Exception as e:
        return jsonify({"success": False, "message": str(e)}), 500

@kite_bp.route('/login-url', methods=['GET'])
def get_login_url(user_email):
    try:
        # Retrieve user's custom API key from the database
        connections_col = get_kite_connections_collection()
        conn = connections_col.find_one({"user_email": user_email.lower()})
        
        api_key = conn.get("api_key") if conn else None
        if not api_key:
            return jsonify({"success": False, "message": "API Key not found. Please save credentials first."}), 400
            
        kite = KiteConnect(api_key=api_key)
        login_url = kite.login_url()
        return jsonify({"success": True, "login_url": login_url})
    except Exception as e:
        return jsonify({"success": False, "message": str(e)}), 500

@kite_bp.route('/status', methods=['GET'])
def get_status(user_email):
    try:
        connections_col = get_kite_connections_collection()
        conn = connections_col.find_one({"user_email": user_email.lower()})
        if conn:
            return jsonify({
                "success": True,
                "connected": conn.get("access_token") is not None,
                "has_credentials": conn.get("api_key") is not None,
                "api_key": conn.get("api_key"),
                "user_id": conn.get("kite_user_id"),
                "connected_at": conn.get("connected_at")
            })
        return jsonify({"success": True, "connected": False, "has_credentials": False})
    except Exception as e:
        return jsonify({"success": False, "message": str(e)}), 500

@kite_bp.route('/disconnect', methods=['POST'])
def disconnect(user_email):
    try:
        connections_col = get_kite_connections_collection()
        # Delete credentials and connection entirely when unlinking
        connections_col.delete_one({"user_email": user_email.lower()})
        return jsonify({"success": True, "message": "Disconnected from Zerodha Kite and cleared custom credentials"})
    except Exception as e:
        return jsonify({"success": False, "message": str(e)}), 500

@kite_bp.route('/session', methods=['POST'])
def exchange_token(user_email):
    try:
        data = request.json or {}
        request_token = data.get('request_token')
        portfolio_id = data.get('portfolio_id', 'default')
        portfolio_name = data.get('portfolio_name', 'My Portfolio')
        
        if not request_token:
            return jsonify({"success": False, "message": "request_token is required"}), 400
            
        # Retrieve user's custom API key and API secret from database
        connections_col = get_kite_connections_collection()
        conn = connections_col.find_one({"user_email": user_email.lower()})
        
        api_key = conn.get("api_key") if conn else None
        api_secret = conn.get("api_secret") if conn else None
        
        if not api_key or not api_secret:
            return jsonify({"success": False, "message": "Zerodha API Key or API Secret not found in database. Configure credentials first."}), 400
            
        kite = KiteConnect(api_key=api_key)
        try:
            session = kite.generate_session(request_token, api_secret=api_secret)
        except Exception as se:
            # Fallback/mock capability if credentials are not active yet
            # Allows manual override and user testing
            if request_token == "mock_token" or api_key == "mock_key":
                session = {
                    "access_token": "mock_access_token_12345",
                    "user_id": "MOCK_USER"
                }
                holdings = [
                    {"tradingsymbol": "RELIANCE", "quantity": 10, "average_price": 2400.0},
                    {"tradingsymbol": "TCS", "quantity": 5, "average_price": 3400.0},
                    {"tradingsymbol": "INFY", "quantity": 15, "average_price": 1500.0}
                ]
                mf_holdings_data = [
                    {
                        "tradingsymbol": "INF209K01157",
                        "fund": "quant Small Cap Fund - Growth Option - Direct Plan",
                        "quantity": 150.5,
                        "average_price": 250.0,
                        "fund_house": "quant Mutual Fund"
                    }
                ]
                class MockKite:
                    def holdings(self): return holdings
                    def mf_holdings(self): return mf_holdings_data
                kite = MockKite()
            else:
                return jsonify({
                    "success": False, 
                    "message": f"KiteConnect Error: {str(se)}. Please ensure API key and secret are active in your Zerodha developer portal. Or use 'mock_token' to test locally."
                }), 400
            
        access_token = session["access_token"]
        user_id = session["user_id"]
        
        # Save connection details
        connections_col.update_one(
            {"user_email": user_email.lower()},
            {
                "$set": {
                    "kite_user_id": user_id,
                    "access_token": access_token,
                    "connected_at": datetime.utcnow().isoformat()
                }
            }
        )
        
        # Fetch stock holdings
        holdings = kite.holdings()
        
        # Map stock holdings and import them (using upsert to preserve manual data)
        positions_col = get_positions_collection()
        
        # Fetch Nifty index baseline for today's date to support correct comparison and avoid division by zero
        from services.portfolio_service import PortfolioService
        today_str = datetime.utcnow().strftime('%Y-%m-%d')
        nifty_baseline = PortfolioService._fetch_historical_price_yahoo("^NSEI", today_str)
        if not nifty_baseline:
            nifty_baseline = PortfolioService._fetch_price_yahoo("^NSEI") or 24000.0
        
        synced_stocks = 0
        for holding in holdings:
            symbol = holding.get("tradingsymbol", "").upper()
            qty = float(holding.get("quantity", 0))
            avg_price = float(holding.get("average_price", 0))
            invested_amount = qty * avg_price
            
            if qty <= 0:
                continue
                
            existing = positions_col.find_one({
                "user_email": user_email.lower(),
                "portfolio_id": portfolio_id,
                "symbol": symbol,
                "source": "kite"
            })
            
            if existing:
                positions_col.update_one(
                    {"_id": existing["_id"]},
                    {
                        "$set": {
                            "quantity": qty,
                            "invested_amount": invested_amount,
                            "nifty_value": nifty_baseline, # Ensure Nifty value is populated on update as well
                            "updated_at": datetime.utcnow().isoformat()
                        }
                    }
                )
            else:
                pos_doc = {
                    "position_id": str(uuid.uuid4()),
                    "user_email": user_email.lower(),
                    "symbol": symbol,
                    "quantity": qty,
                    "buy_date": today_str,
                    "invested_amount": invested_amount,
                    "nifty_value": nifty_baseline,
                    "portfolio_id": portfolio_id,
                    "portfolio_name": portfolio_name,
                    "transaction_type": "BUY",
                    "source": "kite",
                    "created_at": datetime.utcnow().isoformat(),
                    "updated_at": datetime.utcnow().isoformat()
                }
                positions_col.insert_one(pos_doc)
            synced_stocks += 1

        # Fetch mutual fund holdings
        synced_mfs = 0
        try:
            mf_holdings = kite.mf_holdings()
            mf_positions_col = get_mf_positions_collection()
            
            for mf_holding in mf_holdings:
                scheme_code = str(mf_holding.get("tradingsymbol", "")).strip()
                scheme_name = mf_holding.get("fund", "Mutual Fund")
                units = float(mf_holding.get("quantity", 0))
                purchase_nav = float(mf_holding.get("average_price", 0))
                invested_amount = units * purchase_nav
                
                if units <= 0:
                    continue
                    
                existing_mf = mf_positions_col.find_one({
                    "user_email": user_email.lower(),
                    "portfolio_id": portfolio_id,
                    "scheme_code": scheme_code,
                    "source": "kite"
                })
                
                if existing_mf:
                    mf_positions_col.update_one(
                        {"_id": existing_mf["_id"]},
                        {
                            "$set": {
                                "units": units,
                                "purchase_nav": purchase_nav,
                                "invested_amount": invested_amount,
                                "updated_at": datetime.utcnow().isoformat()
                            }
                        }
                    )
                else:
                    mf_doc = {
                        "position_id": str(uuid.uuid4()),
                        "user_email": user_email.lower(),
                        "scheme_code": scheme_code,
                        "scheme_name": scheme_name,
                        "units": units,
                        "purchase_date": datetime.utcnow().strftime('%Y-%m-%d'),
                        "invested_amount": invested_amount,
                        "purchase_nav": purchase_nav,
                        "portfolio_id": portfolio_id,
                        "source": "kite",
                        "created_at": datetime.utcnow().isoformat(),
                        "updated_at": datetime.utcnow().isoformat()
                    }
                    mf_positions_col.insert_one(mf_doc)
                synced_mfs += 1
        except Exception as mf_err:
            print(f"Error fetching/syncing mutual fund holdings: {mf_err}")
            # Keep executing even if MF sync fails (to not break stock sync)
            pass
            
        return jsonify({
            "success": True, 
            "message": f"Synced {synced_stocks} stock holdings & {synced_mfs} mutual fund holdings from Zerodha Connect",
            "user_id": user_id
        })
        
    except Exception as e:
        return jsonify({"success": False, "message": str(e)}), 500
