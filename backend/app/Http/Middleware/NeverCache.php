<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Every reply made by Laravel says "do not store".
 *
 * The ICCR server runs Apache's mod_cache. All our addresses are rewritten to index.php, so Apache keeps them under
 * one name: a stored reply for issue 1 was then given to readers who opened any other issue, for five minutes at a time.
 * Page images are ordinary files with their own addresses; Apache serves them itself and they are still cached.
 */
class NeverCache
{
    public function handle(Request $request, Closure $next): Response
    {
        $response = $next($request);
        $response->headers->set('Cache-Control', 'no-store, private');

        return $response;
    }
}
