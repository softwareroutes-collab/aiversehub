import json
import os
import uuid
from datetime import datetime

# Category mappings
CATEGORY_MAP = {
    'image_generation_tools.json': '3950806c-5d1b-41c2-bada-72c74d2f4efd',  # Image Generation
    'text_generation_tools.json': '1bade04f-1f5a-4635-a085-abeac94a1d0f',  # Content Creation
    'video_generation_tools.json': '56fbdb47-d301-4c27-9056-fbec0870ff3a',  # Video Editing
    'audio_music_tools.json': '54cd415d-b829-45fd-9717-31401ade5550',  # Audio Processing
    'code_assistant_tools.json': '6237ba0c-73ba-4c02-8a74-c541c20f7212',  # Development
    'chatbot_tools.json': '800dbe1c-8182-4a38-9a33-5df4b4b32393',  # Customer Support
    'productivity_tools.json': '2c495b46-a058-4b04-a11c-ec7d461e33a2',  # Productivity
    'design_tools.json': '04b4786e-1a83-4936-afc5-0008eced7250',  # Design
    'data_analytics_tools.json': '71e5c293-169e-46de-b28c-4f05293075c3',  # Data Analysis
    'marketing_sales_tools.json': '1f6be8c8-2a32-4ce4-89c5-a23603b69682',  # Marketing
}

def slugify(text):
    """Convert text to URL-friendly slug"""
    import re
    text = text.lower()
    text = re.sub(r'[^a-z0-9]+', '-', text)
    return text.strip('-')

def process_tool_file(filepath, category_id):
    """Process a research JSON file and return tool records"""
    tools = []
    
    with open(filepath, 'r') as f:
        data = json.load(f)
    
    # Extract tools array from the JSON structure
    tools_data = data.get('tools', [])
    
    for idx, tool in enumerate(tools_data):
        # Generate slug from name
        slug = slugify(tool.get('name', f'tool-{idx}'))
        
        # Map pricing model
        pricing = tool.get('pricing_model', 'Freemium')
        if isinstance(pricing, dict):
            pricing = pricing.get('type', 'Freemium')
        
        # Extract tags from features
        features = tool.get('features', [])
        tags = features[:5] if isinstance(features, list) else []
        
        # Create tool record
        tool_record = {
            'id': str(uuid.uuid4()),
            'name': tool.get('name', 'Unnamed Tool'),
            'slug': slug,
            'description': tool.get('description', ''),
            'website_url': tool.get('website_url', ''),
            'logo_url': tool.get('logo_url'),
            'category_id': category_id,
            'tags': tags,
            'pricing_model': pricing,
            'status': 'approved',
            'view_count': 0,
            'click_count': 0,
            'is_sponsored': False,
            'is_featured': False,
        }
        
        tools.append(tool_record)
    
    return tools

def generate_sql_insert(tools):
    """Generate SQL INSERT statement for tools"""
    if not tools:
        return ""
    
    values = []
    for tool in tools:
        # Escape single quotes in strings
        name = tool['name'].replace("'", "''")
        slug = tool['slug'].replace("'", "''")
        description = tool['description'].replace("'", "''") if tool['description'] else ''
        website_url = tool['website_url'].replace("'", "''") if tool['website_url'] else ''
        logo_url = tool['logo_url'].replace("'", "''") if tool['logo_url'] else 'NULL'
        pricing = tool['pricing_model'].replace("'", "''") if tool['pricing_model'] else 'Freemium'
        
        # Format tags as PostgreSQL array
        tags_str = "'{" + ",".join([f'"{tag.replace("'", "''")}' for tag in tool['tags']]) + "}'"
        
        logo_value = f"'{logo_url}'" if logo_url != 'NULL' else 'NULL'
        
        value = f"""(
    '{tool['id']}',
    '{name}',
    '{slug}',
    '{description}',
    '{website_url}',
    {logo_value},
    '{tool['category_id']}',
    {tags_str},
    '{pricing}',
    '{tool['status']}',
    {tool['view_count']},
    {tool['click_count']},
    {str(tool['is_sponsored']).lower()},
    {str(tool['is_featured']).lower()}
)"""
        values.append(value)
    
    sql = f"""INSERT INTO tools (
    id, name, slug, description, website_url, logo_url, category_id, tags,
    pricing_model, status, view_count, click_count, is_sponsored, is_featured
) VALUES
{','.join(values)}
ON CONFLICT (slug) DO UPDATE SET
    name = EXCLUDED.name,
    description = EXCLUDED.description,
    website_url = EXCLUDED.website_url,
    logo_url = COALESCE(EXCLUDED.logo_url, tools.logo_url),
    tags = EXCLUDED.tags,
    pricing_model = EXCLUDED.pricing_model;
"""
    
    return sql

# Process all files
all_tools = []
research_dir = '/workspace/data/research'

for filename, category_id in CATEGORY_MAP.items():
    filepath = os.path.join(research_dir, filename)
    if os.path.exists(filepath):
        print(f"Processing {filename}...")
        tools = process_tool_file(filepath, category_id)
        all_tools.extend(tools)
        print(f"  Found {len(tools)} tools")

print(f"\nTotal tools to insert: {len(all_tools)}")

# Generate SQL file
sql_content = generate_sql_insert(all_tools)

# Save to file
output_file = '/workspace/aiverse/insert_real_tools.sql'
with open(output_file, 'w') as f:
    f.write("-- Insert real AI tools into database\n")
    f.write(f"-- Generated: {datetime.now().isoformat()}\n")
    f.write(f"-- Total tools: {len(all_tools)}\n\n")
    f.write(sql_content)

print(f"\nSQL file generated: {output_file}")
print(f"Ready to execute with Supabase!")
