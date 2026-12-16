<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\DeviceController;
use App\Http\Controllers\Api\InstallController;
use App\Http\Controllers\Api\InstitutionController;
use App\Http\Controllers\Api\IssueController;
use App\Http\Controllers\Api\MeController;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->middleware('throttle:120,1')->group(function () {
    Route::get('issues', [IssueController::class, 'index']);
    Route::get('issues/{id}', [IssueController::class, 'show'])->whereNumber('id');
    Route::get('filters', [IssueController::class, 'filters']);
    Route::get('institutions', [InstitutionController::class, 'index']);

    Route::middleware('throttle:20,1')->group(function () {
        // every app start (Android and iPhone); a logged-in reader also sends the bearer token
        Route::post('installs', [InstallController::class, 'store']);
        // used by app builds before December 2026
        Route::post('devices', [DeviceController::class, 'store']);
        Route::delete('devices', [DeviceController::class, 'destroy']);
    });

    // Android login (per-number SMS limits are inside OtpService; many mobile users share one IP)
    Route::middleware('throttle:30,1')->prefix('auth')->group(function () {
        Route::post('otp/send', [AuthController::class, 'otpSend']);
        Route::post('otp/verify', [AuthController::class, 'otpVerify']);
        Route::post('google', [AuthController::class, 'google']);
    });

    Route::middleware('auth:sanctum')->group(function () {
        Route::post('auth/logout', [AuthController::class, 'logout']);
        Route::get('me', [MeController::class, 'show']);
        Route::patch('me', [MeController::class, 'update']);
        Route::post('me/location', [MeController::class, 'location']);
        Route::delete('me', [MeController::class, 'destroy']);
    });
});
