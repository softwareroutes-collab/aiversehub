Deno.serve(async (req) => {
    const corsHeaders = {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
        'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
        'Access-Control-Max-Age': '86400',
    };

    if (req.method === 'OPTIONS') {
        return new Response(null, { status: 200, headers: corsHeaders });
    }

    try {
        const { taskType, prompt, systemPrompt, maxTokens } = await req.json();

        if (!taskType || !prompt) {
            throw new Error('taskType and prompt are required');
        }

        const supabaseUrl = Deno.env.get('SUPABASE_URL');
        const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

        // Get active OpenRouter API key
        const settingsResponse = await fetch(`${supabaseUrl}/rest/v1/openrouter_settings?is_active=eq.true&order=created_at.desc&limit=1`, {
            headers: {
                'Authorization': `Bearer ${serviceRoleKey}`,
                'apikey': serviceRoleKey,
            }
        });

        if (!settingsResponse.ok) {
            throw new Error('Failed to fetch OpenRouter settings');
        }

        const settings = await settingsResponse.json();
        if (!settings || settings.length === 0) {
            throw new Error('No active OpenRouter API key found');
        }

        const { api_key: apiKey, base_url: baseUrl } = settings[0];

        // Get model configuration for task type
        const modelResponse = await fetch(
            `${supabaseUrl}/rest/v1/model_configurations?task_type=eq.${taskType}&is_active=eq.true&is_fallback=eq.false&limit=1`,
            {
                headers: {
                    'Authorization': `Bearer ${serviceRoleKey}`,
                    'apikey': serviceRoleKey,
                }
            }
        );

        if (!modelResponse.ok) {
            throw new Error('Failed to fetch model configuration');
        }

        const models = await modelResponse.json();
        if (!models || models.length === 0) {
            throw new Error(`No active model configuration found for task: ${taskType}`);
        }

        const { model_name: modelName, temperature, max_tokens: configMaxTokens } = models[0];

        // Call OpenRouter API
        const openrouterResponse = await fetch(`${baseUrl}/chat/completions`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${apiKey}`,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                model: modelName,
                messages: [
                    ...(systemPrompt ? [{ role: 'system', content: systemPrompt }] : []),
                    { role: 'user', content: prompt }
                ],
                temperature,
                max_tokens: maxTokens || configMaxTokens,
            })
        });

        if (!openrouterResponse.ok) {
            const errorText = await openrouterResponse.text();
            throw new Error(`OpenRouter API error: ${errorText}`);
        }

        const result = await openrouterResponse.json();
        
        // Extract response
        const aiResponse = result.choices?.[0]?.message?.content || '';
        const tokensUsed = result.usage?.total_tokens || 0;
        const cost = (tokensUsed / 1000000) * 0.15; // Approximate cost

        // Log usage
        await fetch(`${supabaseUrl}/rest/v1/api_usage_logs`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${serviceRoleKey}`,
                'apikey': serviceRoleKey,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                task_type: taskType,
                model_used: modelName,
                tokens_consumed: tokensUsed,
                cost,
                success: true,
            })
        });

        return new Response(JSON.stringify({
            data: {
                response: aiResponse,
                tokensUsed,
                cost,
                model: modelName
            }
        }), {
            headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });

    } catch (error) {
        console.error('OpenRouter proxy error:', error);

        // Log error
        const supabaseUrl = Deno.env.get('SUPABASE_URL');
        const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
        
        if (supabaseUrl && serviceRoleKey) {
            await fetch(`${supabaseUrl}/rest/v1/api_usage_logs`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${serviceRoleKey}`,
                    'apikey': serviceRoleKey,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    task_type: 'unknown',
                    model_used: 'unknown',
                    tokens_consumed: 0,
                    cost: 0,
                    success: false,
                    error_message: error.message
                })
            }).catch(() => {}); // Ignore logging errors
        }

        return new Response(JSON.stringify({
            error: {
                code: 'OPENROUTER_PROXY_ERROR',
                message: error.message
            }
        }), {
            status: 500,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
    }
});
