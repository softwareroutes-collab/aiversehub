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
        const supabaseUrl = Deno.env.get('SUPABASE_URL');
        const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

        // Start scraping log
        const logResponse = await fetch(`${supabaseUrl}/rest/v1/scraping_logs`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${serviceRoleKey}`,
                'apikey': serviceRoleKey,
                'Content-Type': 'application/json',
                'Prefer': 'return=representation'
            },
            body: JSON.stringify({
                source: 'automated_scan',
                status: 'running',
                tools_found: 0,
                tools_added: 0,
                duplicates_skipped: 0
            })
        });

        const logData = await logResponse.json();
        const logId = logData[0]?.id;

        // Mock sources - In production, you would integrate with actual APIs
        // For now, we'll create a simple demonstration that adds sample tools
        const mockDiscoveredTools = [
            {
                name: 'AI Writer Pro',
                description: 'Advanced AI-powered content generation tool for marketers and content creators',
                website_url: 'https://aiwriterpro.example.com',
                tags: ['writing', 'content', 'marketing'],
                category_hint: 'Content Creation'
            },
            {
                name: 'CodeAssist AI',
                description: 'Intelligent code completion and debugging assistant for developers',
                website_url: 'https://codeassist.example.com',
                tags: ['coding', 'development', 'debugging'],
                category_hint: 'Development'
            },
            {
                name: 'DataViz Studio',
                description: 'Create stunning data visualizations and dashboards with AI assistance',
                website_url: 'https://dataviz.example.com',
                tags: ['data', 'analytics', 'visualization'],
                category_hint: 'Data Analysis'
            }
        ];

        let toolsFound = mockDiscoveredTools.length;
        let toolsAdded = 0;
        let duplicatesSkipped = 0;

        // Get all categories for mapping
        const categoriesResponse = await fetch(`${supabaseUrl}/rest/v1/categories?select=id,name`, {
            headers: {
                'Authorization': `Bearer ${serviceRoleKey}`,
                'apikey': serviceRoleKey,
            }
        });

        const categories = await categoriesResponse.json();

        // Get existing tools to check for duplicates
        const existingToolsResponse = await fetch(`${supabaseUrl}/rest/v1/tools?select=name,website_url`, {
            headers: {
                'Authorization': `Bearer ${serviceRoleKey}`,
                'apikey': serviceRoleKey,
            }
        });

        const existingTools = await existingToolsResponse.json();

        // Process each discovered tool
        for (const discoveredTool of mockDiscoveredTools) {
            try {
                // Check for duplicates by name or URL
                const isDuplicate = existingTools.some((existing: any) => 
                    existing.name.toLowerCase() === discoveredTool.name.toLowerCase() ||
                    existing.website_url === discoveredTool.website_url
                );

                if (isDuplicate) {
                    duplicatesSkipped++;
                    continue;
                }

                // Use OpenRouter AI for categorization
                let categoryId = null;
                try {
                    const categorizationPrompt = `Given this AI tool:
                    Name: ${discoveredTool.name}
                    Description: ${discoveredTool.description}
                    
                    Available categories: ${categories.map((c: any) => c.name).join(', ')}
                    
                    Which category best fits this tool? Reply with ONLY the category name, nothing else.`;

                    const catResponse = await fetch(`${supabaseUrl}/functions/v1/openrouter-proxy`, {
                        method: 'POST',
                        headers: {
                            'Authorization': `Bearer ${serviceRoleKey}`,
                            'Content-Type': 'application/json',
                        },
                        body: JSON.stringify({
                            taskType: 'categorization',
                            prompt: categorizationPrompt,
                            maxTokens: 50
                        })
                    });

                    if (catResponse.ok) {
                        const catData = await catResponse.json();
                        const suggestedCategory = catData.data?.response?.trim();
                        
                        const matchedCategory = categories.find((c: any) => 
                            c.name.toLowerCase() === suggestedCategory?.toLowerCase()
                        );
                        
                        if (matchedCategory) {
                            categoryId = matchedCategory.id;
                        }
                    }
                } catch (catError) {
                    console.error('Categorization error:', catError);
                }

                // If no category matched, use first category as default
                if (!categoryId && categories.length > 0) {
                    categoryId = categories[0].id;
                }

                // Use OpenRouter AI for summary generation
                let summary = discoveredTool.description;
                try {
                    const summaryPrompt = `Write a compelling 2-sentence marketing summary for this AI tool:
                    Name: ${discoveredTool.name}
                    Description: ${discoveredTool.description}
                    
                    Make it engaging and highlight key benefits.`;

                    const summaryResponse = await fetch(`${supabaseUrl}/functions/v1/openrouter-proxy`, {
                        method: 'POST',
                        headers: {
                            'Authorization': `Bearer ${serviceRoleKey}`,
                            'Content-Type': 'application/json',
                        },
                        body: JSON.stringify({
                            taskType: 'summarization',
                            prompt: summaryPrompt,
                            maxTokens: 150
                        })
                    });

                    if (summaryResponse.ok) {
                        const summaryData = await summaryResponse.json();
                        summary = summaryData.data?.response?.trim() || summary;
                    }
                } catch (summaryError) {
                    console.error('Summary generation error:', summaryError);
                }

                // Generate SEO description
                let seoDescription = discoveredTool.description;
                try {
                    const seoPrompt = `Write a concise SEO meta description (max 160 characters) for:
                    ${discoveredTool.name}: ${discoveredTool.description}`;

                    const seoResponse = await fetch(`${supabaseUrl}/functions/v1/openrouter-proxy`, {
                        method: 'POST',
                        headers: {
                            'Authorization': `Bearer ${serviceRoleKey}`,
                            'Content-Type': 'application/json',
                        },
                        body: JSON.stringify({
                            taskType: 'seo',
                            prompt: seoPrompt,
                            maxTokens: 100
                        })
                    });

                    if (seoResponse.ok) {
                        const seoData = await seoResponse.json();
                        seoDescription = seoData.data?.response?.trim() || seoDescription;
                        // Ensure it's not too long
                        if (seoDescription.length > 160) {
                            seoDescription = seoDescription.substring(0, 157) + '...';
                        }
                    }
                } catch (seoError) {
                    console.error('SEO generation error:', seoError);
                }

                // Generate slug from name
                const slug = discoveredTool.name
                    .toLowerCase()
                    .replace(/[^a-z0-9]+/g, '-')
                    .replace(/^-|-$/g, '');

                // Insert new tool with status 'pending'
                const insertResponse = await fetch(`${supabaseUrl}/rest/v1/tools`, {
                    method: 'POST',
                    headers: {
                        'Authorization': `Bearer ${serviceRoleKey}`,
                        'apikey': serviceRoleKey,
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify({
                        name: discoveredTool.name,
                        slug,
                        description: discoveredTool.description,
                        summary,
                        seo_description: seoDescription,
                        website_url: discoveredTool.website_url,
                        tags: discoveredTool.tags,
                        category_id: categoryId,
                        status: 'pending',
                        view_count: 0,
                        click_count: 0
                    })
                });

                if (insertResponse.ok) {
                    toolsAdded++;
                } else {
                    console.error('Failed to insert tool:', await insertResponse.text());
                }

            } catch (toolError) {
                console.error('Error processing tool:', toolError);
            }
        }

        // Update scraping log
        await fetch(`${supabaseUrl}/rest/v1/scraping_logs?id=eq.${logId}`, {
            method: 'PATCH',
            headers: {
                'Authorization': `Bearer ${serviceRoleKey}`,
                'apikey': serviceRoleKey,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                status: 'completed',
                tools_found: toolsFound,
                tools_added: toolsAdded,
                duplicates_skipped: duplicatesSkipped
            })
        });

        return new Response(JSON.stringify({
            data: {
                success: true,
                summary: {
                    toolsFound,
                    toolsAdded,
                    duplicatesSkipped,
                    message: `Scan completed: ${toolsAdded} new tools added, ${duplicatesSkipped} duplicates skipped`
                }
            }
        }), {
            headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });

    } catch (error) {
        console.error('Scrape tools error:', error);

        // Update log with error
        const supabaseUrl = Deno.env.get('SUPABASE_URL');
        const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
        
        if (supabaseUrl && serviceRoleKey) {
            await fetch(`${supabaseUrl}/rest/v1/scraping_logs`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${serviceRoleKey}`,
                    'apikey': serviceRoleKey,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    source: 'automated_scan',
                    status: 'failed',
                    tools_found: 0,
                    tools_added: 0,
                    duplicates_skipped: 0,
                    error_message: error.message
                })
            }).catch(() => {});
        }

        return new Response(JSON.stringify({
            error: {
                code: 'SCRAPE_ERROR',
                message: error.message
            }
        }), {
            status: 500,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
    }
});
