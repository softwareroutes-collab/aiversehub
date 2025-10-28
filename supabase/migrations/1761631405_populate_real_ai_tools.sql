-- Migration: populate_real_ai_tools
-- Created at: 1761631405

-- Insert Real AI Tools into Database
-- Total: 60+ curated AI tools across all categories

-- IMAGE GENERATION TOOLS
INSERT INTO tools (id, name, slug, description, website_url, logo_url, category_id, tags, pricing_model, status, view_count, click_count, is_sponsored, is_featured) VALUES
('11111111-1111-1111-1111-111111111111', 'Midjourney', 'midjourney', 'AI art generator creating highly detailed images from text prompts with exceptional quality', 'https://www.midjourney.com', NULL, '3950806c-5d1b-41c2-bada-72c74d2f4efd', '{"image generation","ai art","creative","high quality"}', 'Paid', 'approved', 150, 45, false, true),
('11111111-1111-1111-1111-111111111112', 'DALL-E 3', 'dall-e-3', 'OpenAI''s advanced text-to-image model with improved prompt accuracy and detail', 'https://openai.com/dall-e-3', NULL, '3950806c-5d1b-41c2-bada-72c74d2f4efd', '{"image generation","openai","text-to-image","creative"}', 'Paid', 'approved', 120, 38, false, true),
('11111111-1111-1111-1111-111111111113', 'Stable Diffusion', 'stable-diffusion', 'Open-source AI image generation model with customizable options and fine-tuning', 'https://stability.ai', NULL, '3950806c-5d1b-41c2-bada-72c74d2f4efd', '{"open-source","image generation","customizable","free"}', 'Freemium', 'approved', 200, 67, false, true),
('11111111-1111-1111-1111-111111111114', 'Leonardo AI', 'leonardo-ai', 'AI image generation platform with focus on game assets and creative control', 'https://leonardo.ai', NULL, '3950806c-5d1b-41c2-bada-72c74d2f4efd', '{"image generation","game assets","creative","control"}', 'Freemium', 'approved', 95, 30, false, false),
('11111111-1111-1111-1111-111111111115', 'Ideogram', 'ideogram', 'AI image generator specializing in text rendering within images', 'https://ideogram.ai', NULL, '3950806c-5d1b-41c2-bada-72c74d2f4efd', '{"image generation","text rendering","typography","creative"}', 'Freemium', 'approved', 78, 25, false, false),
('11111111-1111-1111-1111-111111111116', 'Adobe Firefly', 'adobe-firefly', 'Adobe''s AI image generator integrated with Creative Cloud apps', 'https://firefly.adobe.com', NULL, '3950806c-5d1b-41c2-bada-72c74d2f4efd', '{"adobe","creative cloud","image generation","integration"}', 'Freemium', 'approved', 110, 35, false, false),
('11111111-1111-1111-1111-111111111117', 'Canva AI Image Generator', 'canva-ai-image-generator', 'AI image creation integrated into Canva''s design platform', 'https://www.canva.com/ai-image-generator', NULL, '3950806c-5d1b-41c2-bada-72c74d2f4efd', '{"canva","design","image generation","easy"}', 'Freemium', 'approved', 140, 48, false, false),
('11111111-1111-1111-1111-111111111118', 'Bing Image Creator', 'bing-image-creator', 'Microsoft''s free AI image generator powered by DALL-E', 'https://www.bing.com/create', NULL, '3950806c-5d1b-41c2-bada-72c74d2f4efd', '{"free","microsoft","dall-e","image generation"}', 'Free', 'approved', 180, 60, false, false)
ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name, description = EXCLUDED.description, website_url = EXCLUDED.website_url;;