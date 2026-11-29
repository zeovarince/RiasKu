<?php

use App\Http\Controllers\Auth\GoogleOAuthController;
use Illuminate\Support\Facades\Route;

Route::get('/', function () {
    return view('welcome');
});

// Google OAuth 2.0 redirect flow. Callback URI harus terdaftar di Google Cloud Console.
// Alias /oauth/google/* disediakan agar hosting 1-domain (SPA + API) tidak bentrok dengan Vue Router /auth/google/callback.
Route::middleware('throttle:30,1')->group(function (): void {
    Route::get('/auth/google/redirect', [GoogleOAuthController::class, 'redirect'])->name('google.redirect');
    Route::get('/auth/google/callback', [GoogleOAuthController::class, 'callback'])->name('google.callback');
    Route::get('/oauth/google/redirect', [GoogleOAuthController::class, 'redirect'])->name('google.oauth.redirect');
    Route::get('/oauth/google/callback', [GoogleOAuthController::class, 'callback'])->name('google.oauth.callback');
});
