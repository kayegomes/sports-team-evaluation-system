
import json
import os
import sys

# Adicionar o diretório raiz ao sys.path para importar os módulos do projeto
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

from src.models.avaliacao import db, Funcionario
from src.main import app

def sync_employees():
    with app.app_context():
        # Carregar mapeamento
        mapeamento_path = os.path.join(os.path.dirname(__file__), '..', 'mapeamento_mentores.json')
        if not os.path.exists(mapeamento_path):
            print("Mapping file not found.")
            return

        with open(mapeamento_path, 'r', encoding='utf-8') as f:
            mapeamento = json.load(f)

        # Extrair funcionários únicos do mapeamento
        funcionarios_mapeamento = {}
        for mentor_email, funcs in mapeamento.items():
            for f in funcs:
                funcionarios_mapeamento[f['email']] = f

        # Sincronizar com o banco
        for email, f_data in funcionarios_mapeamento.items():
            # Tentar encontrar por email ou ID
            funcionario = Funcionario.query.filter((Funcionario.email == email) | (Funcionario.id == f_data['id'])).first()
            
            if funcionario:
                # Atualizar dados existentes
                print(f"Updating: {f_data['nome']} ({email})")
                funcionario.nome = f_data['nome']
                funcionario.cargo = f_data.get('cargo')
                funcionario.funcao = f_data.get('funcao')
                funcionario.departamento = f_data.get('departamento')
                funcionario.email = email # Garantir que o email está correto
                funcionario.ativo = True
                # O ID não deve ser alterado se já existe no banco com outro email, 
                # mas aqui assume-se que o ID é a chave primária e deve bater.
            else:
                # Criar novo
                print(f"Creating: {f_data['nome']} ({email})")
                novo_funcionario = Funcionario(
                    id=f_data['id'],
                    nome=f_data['nome'],
                    email=email,
                    cargo=f_data.get('cargo'),
                    funcao=f_data.get('funcao'),
                    departamento=f_data.get('departamento'),
                    ativo=True
                )
                db.session.add(novo_funcionario)
        
        try:
            db.session.commit()
            print("Sync completed successfully.")
        except Exception as e:
            db.session.rollback()
            print(f"Error during sync: {e}")

if __name__ == "__main__":
    sync_employees()
