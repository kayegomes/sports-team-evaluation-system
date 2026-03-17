"""
Utilitário para filtros por email corporativo
Gerencia o mapeamento mentor -> funcionários
"""
import json
import os

# Emails com acesso irrestrito (visão geral do sistema sem filtro por mentor)
SUPER_VIEWERS = {
    'admin1@empresa.com',
    'admin2@empresa.com',
    'admin3@empresa.com',
}

def is_super_viewer(email: str) -> bool:
    """Retorna True se o email tem acesso irrestrito ao sistema."""
    return email.lower().strip() in SUPER_VIEWERS


class FiltroMentor:
    def __init__(self):
        self.mapeamento = self._carregar_mapeamento()
    
    def _carregar_mapeamento(self):
        """Carrega o mapeamento mentor -> funcionários"""
        try:
            # Caminho para o arquivo de mapeamento
            mapeamento_path = os.path.join(os.path.dirname(__file__), '..', '..', 'mapeamento_mentores.json')
            
            if os.path.exists(mapeamento_path):
                with open(mapeamento_path, 'r', encoding='utf-8') as f:
                    return json.load(f)
            else:
                print(f"Arquivo de mapeamento não encontrado em: {mapeamento_path}")
                return {}
        except Exception as e:
            print(f"Erro ao carregar mapeamento: {e}")
            return {}
    
    def obter_funcionarios_mentor(self, email_mentor):
        """
        Retorna lista de funcionários sob responsabilidade do mentor
        
        Args:
            email_mentor (str): Email do mentor
            
        Returns:
            list: Lista de funcionários (dicionários com nome e email)
        """
        return self.mapeamento.get(email_mentor, [])
    
    def obter_emails_funcionarios_mentor(self, email_mentor):
        """
        Retorna lista de emails dos funcionários sob responsabilidade do mentor
        
        Args:
            email_mentor (str): Email do mentor
            
        Returns:
            list: Lista de emails dos funcionários
        """
        funcionarios = self.obter_funcionarios_mentor(email_mentor)
        return [func['email'] for func in funcionarios]
    
    def obter_ids_funcionarios_mentor(self, email_mentor, funcionarios_db):
        """
        Retorna lista de IDs dos funcionários sob responsabilidade do mentor
        
        Args:
            email_mentor (str): Email do mentor
            funcionarios_db (list): Lista de funcionários do banco de dados
            
        Returns:
            list: Lista de IDs dos funcionários
        """
        emails_funcionarios = self.obter_emails_funcionarios_mentor(email_mentor)
        ids_funcionarios = []
        
        for funcionario in funcionarios_db:
            if funcionario.email in emails_funcionarios:
                ids_funcionarios.append(funcionario.id)
        
        return ids_funcionarios
    
    def mentor_pode_acessar_funcionario(self, email_mentor, email_funcionario):
        """
        Verifica se o mentor pode acessar dados de um funcionário específico
        
        Args:
            email_mentor (str): Email do mentor
            email_funcionario (str): Email do funcionário
            
        Returns:
            bool: True se pode acessar, False caso contrário
        """
        emails_funcionarios = self.obter_emails_funcionarios_mentor(email_mentor)
        return email_funcionario in emails_funcionarios
    
    def mentor_pode_acessar_funcionario_por_id(self, email_mentor, id_funcionario, funcionarios_db):
        """
        Verifica se o mentor pode acessar dados de um funcionário específico por ID
        
        Args:
            email_mentor (str): Email do mentor
            id_funcionario (int): ID do funcionário
            funcionarios_db (list): Lista de funcionários do banco de dados
            
        Returns:
            bool: True se pode acessar, False caso contrário
        """
        ids_funcionarios = self.obter_ids_funcionarios_mentor(email_mentor, funcionarios_db)
        return id_funcionario in ids_funcionarios
    
    def filtrar_funcionarios_por_mentor(self, email_mentor, funcionarios_db):
        """
        Filtra lista de funcionários retornando apenas os do mentor
        
        Args:
            email_mentor (str): Email do mentor
            funcionarios_db (list): Lista de funcionários do banco de dados
            
        Returns:
            list: Lista filtrada de funcionários
        """
        emails_funcionarios = self.obter_emails_funcionarios_mentor(email_mentor)
        funcionarios_filtrados = []
        
        for funcionario in funcionarios_db:
            if funcionario.email in emails_funcionarios:
                funcionarios_filtrados.append(funcionario)
        
        return funcionarios_filtrados
    
    def filtrar_avaliacoes_por_mentor(self, email_mentor, avaliacoes_db):
        """
        Filtra lista de avaliações retornando apenas as do mentor
        
        Args:
            email_mentor (str): Email do mentor
            avaliacoes_db (list): Lista de avaliações do banco de dados
            
        Returns:
            list: Lista filtrada de avaliações
        """
        avaliacoes_filtradas = []
        
        for avaliacao in avaliacoes_db:
            if avaliacao.email_avaliador == email_mentor:
                avaliacoes_filtradas.append(avaliacao)
        
        return avaliacoes_filtradas
    
    def filtrar_dossies_por_mentor(self, email_mentor, dossies_db):
        """
        Filtra lista de dossiês retornando apenas os do mentor
        
        Args:
            email_mentor (str): Email do mentor
            dossies_db (list): Lista de dossiês do banco de dados
            
        Returns:
            list: Lista filtrada de dossiês
        """
        dossies_filtrados = []
        
        for dossie in dossies_db:
            if dossie.email_mentor == email_mentor:
                dossies_filtrados.append(dossie)
        
        return dossies_filtrados
    
    def obter_estatisticas_mentor(self, email_mentor):
        """
        Retorna estatísticas do mentor
        
        Args:
            email_mentor (str): Email do mentor
            
        Returns:
            dict: Estatísticas do mentor
        """
        funcionarios = self.obter_funcionarios_mentor(email_mentor)
        
        return {
            'email_mentor': email_mentor,
            'total_funcionarios': len(funcionarios),
            'funcionarios': funcionarios
        }

# Instância global do filtro
filtro_mentor = FiltroMentor()

