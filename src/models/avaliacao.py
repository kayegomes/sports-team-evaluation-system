from flask_sqlalchemy import SQLAlchemy
from datetime import datetime

db = SQLAlchemy()

class Funcionario(db.Model):
    __tablename__ = 'funcionarios'
    
    id = db.Column(db.Integer, primary_key=True)
    nome = db.Column(db.String(100), nullable=False)
    cargo = db.Column(db.String(100))
    funcao = db.Column(db.String(50))  # NARRADOR, COMENTARISTA_JORNALISTA, COMENTARISTA_EX_ATLETA
    departamento = db.Column(db.String(100))
    email = db.Column(db.String(100), unique=True, nullable=False)
    foto_url = db.Column(db.String(255))
    ativo = db.Column(db.Boolean, default=True)
    data_criacao = db.Column(db.DateTime, default=datetime.utcnow)
    
    # Relacionamentos
    avaliacoes_recebidas = db.relationship('Avaliacao', foreign_keys='Avaliacao.id_avaliado', backref='avaliado')
    dossies = db.relationship('Dossie', backref='funcionario')
    
    def to_dict(self):
        return {
            'id': self.id,
            'nome': self.nome,
            'cargo': self.cargo,
            'funcao': self.funcao,
            'departamento': self.departamento,
            'email': self.email,
            'foto_url': self.foto_url,
            'ativo': self.ativo,
            'data_criacao': self.data_criacao.isoformat() if self.data_criacao else None
        }

class CriterioAvaliacao(db.Model):
    __tablename__ = 'criterios_avaliacao'
    
    id = db.Column(db.Integer, primary_key=True)
    nome = db.Column(db.String(100), nullable=False)
    descricao = db.Column(db.Text)
    ordem = db.Column(db.Integer, default=0)
    ativo = db.Column(db.Boolean, default=True)
    
    # Relacionamentos
    detalhes_avaliacao = db.relationship('DetalheAvaliacao', backref='criterio')
    textos_criterio = db.relationship('TextoCriterio', backref='criterio')
    
    def to_dict(self):
        return {
            'id': self.id,
            'nome': self.nome,
            'descricao': self.descricao,
            'ordem': self.ordem,
            'ativo': self.ativo
        }

class TextoCriterio(db.Model):
    __tablename__ = 'textos_criterio'
    
    id = db.Column(db.Integer, primary_key=True)
    id_criterio = db.Column(db.Integer, db.ForeignKey('criterios_avaliacao.id'), nullable=False)
    funcao = db.Column(db.String(50), nullable=False)  # NARRADOR, COMENTARISTA_JORNALISTA, COMENTARISTA_EX_ATLETA
    texto = db.Column(db.Text, nullable=False)
    
    def to_dict(self):
        return {
            'id': self.id,
            'id_criterio': self.id_criterio,
            'funcao': self.funcao,
            'texto': self.texto
        }

class Avaliacao(db.Model):
    __tablename__ = 'avaliacoes'
    
    id = db.Column(db.Integer, primary_key=True)
    email_avaliador = db.Column(db.String(100), nullable=False)  # Email de quem avalia
    id_avaliado = db.Column(db.Integer, db.ForeignKey('funcionarios.id'), nullable=False)
    modalidade = db.Column(db.String(20), nullable=False)  # FUTEBOL ou MULTIMODALIDADES
    data_avaliacao = db.Column(db.DateTime, default=datetime.utcnow)
    pontuacao_geral = db.Column(db.Numeric(3, 2))
    comentarios_gerais = db.Column(db.Text)
    status = db.Column(db.String(20), default='ativa')
    
    # Relacionamentos
    detalhes = db.relationship('DetalheAvaliacao', backref='avaliacao', cascade='all, delete-orphan')
    
    def to_dict(self):
        return {
            'id': self.id,
            'email_avaliador': self.email_avaliador,
            'id_avaliado': self.id_avaliado,
            'avaliado_nome': self.avaliado.nome if self.avaliado else None,
            'modalidade': self.modalidade,
            'data_avaliacao': self.data_avaliacao.isoformat() if self.data_avaliacao else None,
            'pontuacao_geral': float(self.pontuacao_geral) if self.pontuacao_geral else None,
            'comentarios_gerais': self.comentarios_gerais,
            'status': self.status,
            'detalhes': [detalhe.to_dict() for detalhe in self.detalhes]
        }

class DetalheAvaliacao(db.Model):
    __tablename__ = 'detalhes_avaliacao'
    
    id = db.Column(db.Integer, primary_key=True)
    id_avaliacao = db.Column(db.Integer, db.ForeignKey('avaliacoes.id'), nullable=False)
    id_criterio = db.Column(db.Integer, db.ForeignKey('criterios_avaliacao.id'), nullable=False)
    pontuacao = db.Column(db.Integer, nullable=False)  # 1-4 estrelas
    comentario = db.Column(db.Text)
    
    def to_dict(self):
        return {
            'id': self.id,
            'id_avaliacao': self.id_avaliacao,
            'id_criterio': self.id_criterio,
            'criterio_nome': self.criterio.nome if self.criterio else None,
            'pontuacao': self.pontuacao,
            'comentario': self.comentario
        }

class Dossie(db.Model):
    __tablename__ = 'dossies'
    
    id = db.Column(db.Integer, primary_key=True)
    id_funcionario = db.Column(db.Integer, db.ForeignKey('funcionarios.id'), nullable=False)
    email_mentor = db.Column(db.String(100), nullable=False)
    
    # Novos campos conforme especificação
    topico = db.Column(db.String(50), nullable=False)  # Repertório, Precisão, Comunicação, Escalabilidade, Comportamental
    data_evento = db.Column(db.Date, nullable=False)
    evento = db.Column(db.String(200), nullable=False)
    tipo_evento = db.Column(db.String(50), nullable=False)  # Futebol, Multimodalidades
    pontos_fortes = db.Column(db.Text, nullable=False)
    pontos_desenvolver = db.Column(db.Text, nullable=False)
    
    # Campos de controle (mantidos para compatibilidade)
    titulo = db.Column(db.String(200), nullable=True)  # Gerado automaticamente
    conteudo = db.Column(db.Text, nullable=True)  # Gerado automaticamente
    data_criacao = db.Column(db.DateTime, default=datetime.utcnow)
    data_atualizacao = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    ativo = db.Column(db.Boolean, default=True)
    
    def to_dict(self):
        return {
            'id': self.id,
            'id_funcionario': self.id_funcionario,
            'funcionario_nome': self.funcionario.nome if self.funcionario else None,
            'email_mentor': self.email_mentor,
            'topico': self.topico,
            'data_evento': self.data_evento.isoformat() if self.data_evento else None,
            'evento': self.evento,
            'tipo_evento': self.tipo_evento,
            'pontos_fortes': self.pontos_fortes,
            'pontos_desenvolver': self.pontos_desenvolver,
            'titulo': self.titulo,
            'conteudo': self.conteudo,
            'data_criacao': self.data_criacao.isoformat() if self.data_criacao else None,
            'data_atualizacao': self.data_atualizacao.isoformat() if self.data_atualizacao else None,
            'ativo': self.ativo
        }

