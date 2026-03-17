from flask import Blueprint, request, jsonify
from src.models.avaliacao import db, Dossie, Funcionario
from src.routes.auth import require_auth, get_current_user_email
from src.utils.filtros import filtro_mentor, is_super_viewer

dossies_bp = Blueprint('dossies', __name__)

@dossies_bp.route('/dossies', methods=['GET'])
@require_auth
def listar_dossies():
    """Listar dossiês — todos se for super viewer, ou apenas os do mentor logado"""
    try:
        email_mentor = get_current_user_email()
        
        dossies = Dossie.query.filter_by(ativo=True).order_by(Dossie.data_atualizacao.desc()).all()
        
        if is_super_viewer(email_mentor):
            dossies_filtrados = dossies  # vê todos
        else:
            dossies_filtrados = filtro_mentor.filtrar_dossies_por_mentor(email_mentor, dossies)
        
        return jsonify({
            'success': True,
            'dossies': [d.to_dict() for d in dossies_filtrados]
        })
        
    except Exception as e:
        return jsonify({'success': False, 'message': f'Erro interno: {str(e)}'}), 500

@dossies_bp.route('/funcionarios/meus', methods=['GET'])
@require_auth
def listar_meus_funcionarios():
    """Listar apenas funcionários do mentor logado"""
    try:
        email_mentor = get_current_user_email()
        
        # Buscar todos os funcionários ativos
        funcionarios = Funcionario.query.filter_by(ativo=True).all()
        
        # Filtrar apenas funcionários do mentor logado
        funcionarios_filtrados = filtro_mentor.filtrar_funcionarios_por_mentor(email_mentor, funcionarios)
        
        return jsonify({
            'success': True,
            'funcionarios': [func.to_dict() for func in funcionarios_filtrados]
        })
        
    except Exception as e:
        return jsonify({
            'success': False,
            'message': f'Erro interno: {str(e)}'
        }), 500
@dossies_bp.route('/dossies/funcionarios-disponiveis', methods=['GET'])
@require_auth
def listar_funcionarios_para_dossies():
    """Listar apenas funcionários que o mentor pode criar dossiês"""
    try:
        email_mentor = get_current_user_email()
        print(f"Carregando funcionários para mentor: {email_mentor}")
        
        # Buscar todos os funcionários ativos
        funcionarios = Funcionario.query.filter_by(ativo=True).all()
        print(f"Total de funcionários ativos: {len(funcionarios)}")
        
        # Filtrar apenas funcionários do mentor logado
        funcionarios_filtrados = filtro_mentor.filtrar_funcionarios_por_mentor(email_mentor, funcionarios)
        print(f"Funcionários filtrados para mentor: {len(funcionarios_filtrados)}")
        
        return jsonify({
            'success': True,
            'funcionarios': [func.to_dict() for func in funcionarios_filtrados]
        })
        
    except Exception as e:
        print(f"Erro na rota funcionarios-disponiveis: {str(e)}")
        return jsonify({
            'success': False,
            'message': f'Erro interno: {str(e)}'
        }), 500
    
@dossies_bp.route('/dossies', methods=['POST'])
@require_auth
def criar_dossie():
    """Criar novo dossiê"""
    try:
        data = request.get_json()
        
        # Validações dos novos campos obrigatórios
        campos_obrigatorios = [
            ('id_funcionario', 'ID do funcionário é obrigatório'),
            ('topico', 'Tópico é obrigatório'),
            ('data_evento', 'Data do evento é obrigatória'),
            ('evento', 'Evento é obrigatório'),
            ('tipo_evento', 'Tipo de evento é obrigatório'),
            
            
        ]
        
        for campo, mensagem in campos_obrigatorios:
            if not data.get(campo):
                return jsonify({
                    'success': False,
                    'message': mensagem
                }), 400
        
        # Verificar se funcionário existe
        funcionario = Funcionario.query.get(data['id_funcionario'])
        if not funcionario:
            return jsonify({
                'success': False,
                'message': 'Funcionário não encontrado'
            }), 404
        
        # VERIFICAÇÃO DE PERMISSÃO: Mentor só pode criar dossiê para seus funcionários
        email_mentor = get_current_user_email()
        if not filtro_mentor.mentor_pode_acessar_funcionario_por_id(
            email_mentor, 
            data['id_funcionario'], 
            [funcionario]  # Passa o funcionário como lista
        ):
            return jsonify({
                'success': False,
                'message': 'Você não tem permissão para criar dossiê para este funcionário'
            }), 403
        
        # Converter data do evento
        from datetime import datetime
        try:
            data_evento = datetime.strptime(data['data_evento'], '%Y-%m-%d').date()
        except ValueError:
            return jsonify({
                'success': False,
                'message': 'Formato de data inválido. Use YYYY-MM-DD'
            }), 400
        
        # Gerar título automaticamente
        titulo_auto = f"{data['topico']} - {funcionario.nome} - {data['evento']}"
        
        # Gerar conteúdo automaticamente
        conteudo_auto = f"""


Funcionário: {funcionario.nome}
Tópico: {data['topico']}
Data do Evento: {data_evento.strftime('%d/%m/%Y')}
Evento: {data['evento']}
Tipo de Evento: {data['tipo_evento']}

PONTOS FORTES:
{data['pontos_fortes']}

PONTOS A DESENVOLVER:
{data['pontos_desenvolver']}
        """.strip()
        
        # Criar dossiê
        dossie = Dossie(
            id_funcionario=data['id_funcionario'],
            email_mentor=get_current_user_email(),
            topico=data['topico'],
            data_evento=data_evento,
            evento=data['evento'],
            tipo_evento=data['tipo_evento'],
            pontos_fortes=data.get('pontos_fortes', ''),
            pontos_desenvolver=data.get('pontos_desenvolver', ''),
            titulo=titulo_auto,
            conteudo=conteudo_auto
        )
        
        db.session.add(dossie)
        db.session.commit()
        
        return jsonify({
            'success': True,
            'message': 'Dossiê criado com sucesso',
            'dossie': dossie.to_dict()
        })
        
    except Exception as e:
        db.session.rollback()
        return jsonify({
            'success': False,
            'message': f'Erro interno: {str(e)}'
        }), 500

@dossies_bp.route('/dossies/<int:dossie_id>', methods=['GET'])
@require_auth
def obter_dossie(dossie_id):
    """Obter dossiê específico"""
    try:
        dossie = Dossie.query.get(dossie_id)
        
        if not dossie or not dossie.ativo:
            return jsonify({
                'success': False,
                'message': 'Dossiê não encontrado'
            }), 404
        
        return jsonify({
            'success': True,
            'dossie': dossie.to_dict()
        })
        
    except Exception as e:
        return jsonify({
            'success': False,
            'message': f'Erro interno: {str(e)}'
        }), 500

@dossies_bp.route('/dossies/<int:dossie_id>', methods=['PUT'])
@require_auth
def atualizar_dossie(dossie_id):
    """Atualizar dossiê"""
    try:
        dossie = Dossie.query.get(dossie_id)
        
        if not dossie or not dossie.ativo:
            return jsonify({
                'success': False,
                'message': 'Dossiê não encontrado'
            }), 404
        
        # Verificar se o usuário é o mentor que criou o dossiê
        current_email = get_current_user_email()
        if dossie.email_mentor != current_email:
            return jsonify({
                'success': False,
                'message': 'Você só pode editar dossiês criados por você'
            }), 403
        
        data = request.get_json()
        funcionario = Funcionario.query.get(dossie.id_funcionario)
        
        # Atualizar campos dos novos dossiês
        if 'topico' in data:
            if not data['topico']:
                return jsonify({
                    'success': False,
                    'message': 'Tópico é obrigatório'
                }), 400
            dossie.topico = data['topico']
        
        if 'data_evento' in data:
            if not data['data_evento']:
                return jsonify({
                    'success': False,
                    'message': 'Data do evento é obrigatória'
                }), 400
            try:
                from datetime import datetime
                dossie.data_evento = datetime.strptime(data['data_evento'], '%Y-%m-%d').date()
            except ValueError:
                return jsonify({
                    'success': False,
                    'message': 'Formato de data inválido. Use YYYY-MM-DD'
                }), 400
        
        if 'evento' in data:
            if not data['evento']:
                return jsonify({
                    'success': False,
                    'message': 'Evento é obrigatório'
                }), 400
            dossie.evento = data['evento']
        
        if 'tipo_evento' in data:
            if not data['tipo_evento']:
                return jsonify({
                    'success': False,
                    'message': 'Tipo de evento é obrigatório'
                }), 400
            dossie.tipo_evento = data['tipo_evento']
        
        if 'pontos_fortes' in data:
            
            dossie.pontos_fortes = data['pontos_fortes']
        
        if 'pontos_desenvolver' in data:
            
            dossie.pontos_desenvolver = data['pontos_desenvolver']
        
        # Regenerar título e conteúdo automaticamente
        if funcionario:
            dossie.titulo = f"{dossie.topico} - {funcionario.nome} - {dossie.evento}"
            dossie.conteudo = f"""


Funcionário: {funcionario.nome}
Tópico: {dossie.topico}
Data do Evento: {dossie.data_evento.strftime('%d/%m/%Y')}
Evento: {dossie.evento}
Tipo de Evento: {dossie.tipo_evento}

PONTOS FORTES:
{dossie.pontos_fortes}

PONTOS A DESENVOLVER:
{dossie.pontos_desenvolver}
            """.strip()
        
        db.session.commit()
        
        return jsonify({
            'success': True,
            'message': 'Dossiê atualizado com sucesso',
            'dossie': dossie.to_dict()
        })
        
    except Exception as e:
        db.session.rollback()
        return jsonify({
            'success': False,
            'message': f'Erro interno: {str(e)}'
        }), 500

@dossies_bp.route('/dossies/<int:dossie_id>', methods=['DELETE'])
@require_auth
def excluir_dossie(dossie_id):
    """Excluir dossiê (soft delete)"""
    try:
        dossie = Dossie.query.get(dossie_id)
        
        if not dossie or not dossie.ativo:
            return jsonify({
                'success': False,
                'message': 'Dossiê não encontrado'
            }), 404
        
        # Verificar se o usuário é o mentor que criou o dossiê
        current_email = get_current_user_email()
        if dossie.email_mentor != current_email:
            return jsonify({
                'success': False,
                'message': 'Você só pode excluir dossiês criados por você'
            }), 403
        
        # Soft delete
        dossie.ativo = False
        db.session.commit()
        
        return jsonify({
            'success': True,
            'message': 'Dossiê excluído com sucesso'
        })
        
    except Exception as e:
        db.session.rollback()
        return jsonify({
            'success': False,
            'message': f'Erro interno: {str(e)}'
        }), 500

@dossies_bp.route('/dossies/funcionario/<int:funcionario_id>', methods=['GET'])
@require_auth
def listar_dossies_funcionario(funcionario_id):
    """Listar dossiês de um funcionário específico - COM FILTRO"""
    try:
        email_mentor = get_current_user_email()
        
        funcionario = Funcionario.query.get(funcionario_id)
        if not funcionario:
            return jsonify({
                'success': False,
                'message': 'Funcionário não encontrado'
            }), 404
        
        # Verificar se mentor pode acessar este funcionário
        if not filtro_mentor.mentor_pode_acessar_funcionario_por_id(email_mentor, funcionario_id, [funcionario]):
            return jsonify({
                'success': False,
                'message': 'Você não tem permissão para ver dossiês deste funcionário'
            }), 403
        
        dossies = Dossie.query.filter_by(
            id_funcionario=funcionario_id,
            ativo=True
        ).order_by(Dossie.data_atualizacao.desc()).all()
        
        return jsonify({
            'success': True,
            'funcionario': funcionario.to_dict(),
            'dossies': [dossie.to_dict() for dossie in dossies]
        })
        
    except Exception as e:
        return jsonify({
            'success': False,
            'message': f'Erro interno: {str(e)}'
        }), 500

