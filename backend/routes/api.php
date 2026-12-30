<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\ContributionController;
use App\Http\Controllers\Api\DeviceController;
use App\Http\Controllers\Api\FeedbackController;
use App\Http\Controllers\Api\InstallController;
use App\Http\Controllers\Api\InstitutionController;
use App\Http\Controllers\Api\IssueController;
use App\Http\Controllers\Api\MeController;
use App\Http\Controllers\Api\SocialController;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->middleware('throttle:120,1')->group(function () {
    Route::get('issues', [IssueController::class, 'index']);
    Route::get('issues/{id}', [IssueController::class, 'show'])->whereNumber('id');
    Route::get('filters', [IssueController::class, 'filters']);
    Route::get('contributions/config', [ContributionController::class, 'config']);
    Route::get('issues/{id}/comments', [SocialController::class, 'comments'])->whereNumber('id');
    Route::get('issues/{id}/social', [SocialController::class, 'show'])->whereNumber('id');
    Route::get('institutions', [InstitutionController::class, 'index']);
    Route::get('feedback/issues', [FeedbackController::class, 'issues']);

    Route::middleware('throttle:20,1')->group(function () {
        // every app start (Android and iPhone); a logged-in reader also sends the bearer token
        Route::post('installs', [InstallController::class, 'store']);
        // used by app builds before December 2026
        Route::post('devices', [DeviceController::class, 'store']);
        Route::delete('devices', [DeviceController::class, 'destroy']);
    });

    // Login (the limits per e-mail address are inside OtpService; many mobile users share one IP)
    Route::middleware('throttle:30,1')->prefix('auth')->group(function () {
        // app 1.3.0 and older: SMS OTP was removed in December 2026
        Route::post('otp/send', [AuthController::class, 'smsRetired']);
        Route::post('otp/verify', [AuthController::class, 'smsRetired']);
        Route::post('email/send', [AuthController::class, 'emailSend']);
        Route::post('email/verify', [AuthController::class, 'emailVerify']);
        Route::post('google', [AuthController::class, 'google']);
    });

    Route::middleware('auth:sanctum')->group(function () {
        Route::post('auth/logout', [AuthController::class, 'logout']);
        Route::get('me', [MeController::class, 'show']);
        Route::patch('me', [MeController::class, 'update']);
        Route::post('me/location', [MeController::class, 'location']);
        Route::delete('me', [MeController::class, 'destroy']);

        Route::post('issues/{id}/like', [SocialController::class, 'like'])->whereNumber('id');
        Route::delete('issues/{id}/like', [SocialController::class, 'unlike'])->whereNumber('id');
        Route::post('issues/{id}/comments', [SocialController::class, 'comment'])->whereNumber('id');
        Route::delete('comments/{comment}', [SocialController::class, 'deleteComment']);
        Route::post('comments/{comment}/report', [SocialController::class, 'report']);
        Route::get('me/blocks', [SocialController::class, 'blocks']);
        Route::post('users/{user}/block', [SocialController::class, 'block']);
        Route::delete('users/{user}/block', [SocialController::class, 'unblock']);

        Route::get('me/contributions', [ContributionController::class, 'mine']);
        Route::post('contributions', [ContributionController::class, 'store']);
        Route::get('me/feedback', [FeedbackController::class, 'mine']);
        Route::post('feedback', [FeedbackController::class, 'store']);
    });
});
