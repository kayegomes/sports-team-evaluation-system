from flask import Blueprint, request, jsonify, session
import re

auth_bp = Blueprint('auth', __name__)

ADMIN_EMAIL = 'admin@empresa.com'

def validar_email_corporativo(email):
    """Valida se o email Ã© do domÃ­nio @empresa.com"""
    if not email:
        return False
    pattern = r'^[a-zA-Z0-9._%+-]+@g\.Empresa$'
    return re.match(pattern, email) is not None

@auth_bp.route('/login', methods=['POST'])
def login():
    """Endpoint para login por email corporativo"""
    try:
        data = request.get_json()
        email = data.get('email', '').strip().lower()
        
        if not email:
            return jsonify({'success': False, 'message': 'Email Ã© obrigatÃ³rio'}), 400
        
        if not validar_email_corporativo(email):
            return jsonify({'success': False, 'message': 'Email deve ser do domÃ­nio @empresa.com'}), 400
        
        is_admin = (email == ADMIN_EMAIL)
        
        session['user_email'] = email
        session['authenticated'] = True
        session['is_admin'] = is_admin
        
        return jsonify({
            'success': True,
            'message': 'Login realizado com sucesso',
            'user': {
                'email': email,
                'is_admin': is_admin
            }
        })
        
    except Exception as e:
        return jsonify({'success': False, 'message': f'Erro interno: {str(e)}'}), 500

@auth_bp.route('/logout', methods=['POST'])
def logout():
    """Endpoint para logout"""
    try:
        session.clear()
        return jsonify({'success': True, 'message': 'Logout realizado com sucesso'})
    except Exception as e:
        return jsonify({'success': False, 'message': f'Erro interno: {str(e)}'}), 500

@auth_bp.route('/check', methods=['GET'])
def check_auth():
    """Verifica se o usuÃ¡rio estÃ¡ autenticado"""
    try:
        if session.get('authenticated') and session.get('user_email'):
            return jsonify({
                'success': True,
                'authenticated': True,
                'user': {
                    'email': session.get('user_email'),
                    'is_admin': session.get('is_admin', False)
                }
            })
        else:
            return jsonify({'success': True, 'authenticated': False})
    except Exception as e:
        return jsonify({'success': False, 'message': f'Erro interno: {str(e)}'}), 500

def require_auth(f):
    """Decorator para rotas que requerem autenticaÃ§Ã£o"""
    from functools import wraps
    @wraps(f)
    def decorated_function(*args, **kwargs):
        if not session.get('authenticated') or not session.get('user_email'):
            return jsonify({'success': False, 'message': 'Acesso negado. FaÃ§a login primeiro.'}), 401
        return f(*args, **kwargs)
    return decorated_function

def get_current_user_email():
    """Retorna o email do usuÃ¡rio logado"""
    return session.get('user_email')

