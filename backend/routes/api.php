<?php

use App\Http\Controllers\Api\DeviceController;
use App\Http\Controllers\Api\IssueController;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->middleware('throttle:120,1')->group(function () {
    Route::get('issues', [IssueController::class, 'index']);
    Route::get('issues/{id}', [IssueController::class, 'show'])->whereNumber('id');
    Route::get('filters', [IssueController::class, 'filters']);

    Route::middleware('throttle:20,1')->group(function () {
        Route::post('devices', [DeviceController::class, 'store']);
        Route::delete('devices', [DeviceController::class, 'destroy']);
    });
});
