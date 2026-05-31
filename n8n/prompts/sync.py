import json
import os

def main():
    # El script está en n8n/prompts/sync.py, por lo que base_dir es n8n/
    current_dir = os.path.dirname(os.path.abspath(__file__))
    template_path = os.path.join(current_dir, 'construir_prompt_especialista.template.js')
    workflow_path = os.path.join(os.path.dirname(current_dir), 'auditoria_workflow.json')

    print(f"Leyendo plantilla desde: {template_path}")
    print(f"Actualizando workflow en: {workflow_path}")

    if not os.path.exists(template_path):
        print(f"Error: No se encuentra la plantilla en {template_path}")
        return

    if not os.path.exists(workflow_path):
        print(f"Error: No se encuentra el workflow en {workflow_path}")
        return

    # Leer el archivo de plantilla JS
    with open(template_path, 'r', encoding='utf-8') as f:
        js_code = f.read()

    # Leer el JSON del workflow
    with open(workflow_path, 'r', encoding='utf-8') as f:
        workflow = json.load(f)

    # Buscar el nodo y actualizar el código
    found = False
    for node in workflow.get('nodes', []):
        if node.get('name') == 'Construir prompt especialista':
            if 'parameters' not in node:
                node['parameters'] = {}
            node['parameters']['jsCode'] = js_code
            found = True
            break

    if not found:
        print("Error: No se encontró el nodo 'Construir prompt especialista' en el workflow.")
        return

    # Guardar el JSON del workflow de vuelta
    with open(workflow_path, 'w', encoding='utf-8') as f:
        json.dump(workflow, f, indent=2, ensure_ascii=False)
        # Añadir un salto de línea al final del archivo para mantener consistencia
        f.write('\n')

    print("Éxito: Sincronización completada correctamente.")

if __name__ == '__main__':
    main()
