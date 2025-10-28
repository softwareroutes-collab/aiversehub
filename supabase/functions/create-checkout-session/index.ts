Deno.serve(async (req) => {
    const corsHeaders = {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Max-Age': '86400',
    };

    if (req.method === 'OPTIONS') {
        return new Response(null, { status: 200, headers: corsHeaders });
    }

    try {
        const { priceId, userId } = await req.json();

        if (!priceId || !userId) {
            throw new Error('priceId and userId are required');
        }

        const stripeKey = Deno.env.get('STRIPE_SECRET_KEY');
        const siteUrl = Deno.env.get('SITE_URL') || 'http://localhost:3000';

        if (!stripeKey) {
            throw new Error('Stripe not configured. Please add STRIPE_SECRET_KEY to Edge Function secrets.');
        }

        // Create Stripe checkout session
        const checkoutSession = await fetch('https://api.stripe.com/v1/checkout/sessions', {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${stripeKey}`,
                'Content-Type': 'application/x-www-form-urlencoded',
            },
            body: new URLSearchParams({
                'mode': 'subscription',
                'payment_method_types[]': 'card',
                'line_items[0][price]': priceId,
                'line_items[0][quantity]': '1',
                'success_url': `${siteUrl}/dashboard?session_id={CHECKOUT_SESSION_ID}`,
                'cancel_url': `${siteUrl}/pricing`,
                'client_reference_id': userId,
                'allow_promotion_codes': 'true',
            }).toString()
        });

        if (!checkoutSession.ok) {
            const error = await checkoutSession.text();
            throw new Error(`Stripe API error: ${error}`);
        }

        const session = await checkoutSession.json();

        return new Response(JSON.stringify({
            data: {
                sessionId: session.id,
                url: session.url
            }
        }), {
            headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });

    } catch (error) {
        console.error('Create checkout session error:', error);

        return new Response(JSON.stringify({
            error: {
                code: 'CHECKOUT_ERROR',
                message: error.message
            }
        }), {
            status: 500,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
    }
});
