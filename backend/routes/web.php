<?php

use App\Http\Controllers\Admin\AuthController;
use App\Http\Controllers\Admin\ImportController;
use App\Http\Controllers\Admin\InstitutionController;
use App\Http\Controllers\Admin\IssueController;
use App\Http\Controllers\Admin\PageController;
use App\Http\Controllers\Admin\ReaderController;
use Illuminate\Support\Facades\Route;

// Full URLs via route(): Route::redirect() makes host-relative links that drop the /gagananchal-app folder.
Route::get('/', fn () => redirect()->route('admin.issues.index'));

// Linked from Google Play: how a reader deletes their account and data.
Route::view('account-deletion', 'account-deletion')->name('account-deletion');

Route::middleware('guest')->group(function () {
    Route::get('admin/login', [AuthController::class, 'show'])->name('login');
    Route::post('admin/login', [AuthController::class, 'login'])->middleware('throttle:5,1');
});

Route::middleware('auth')->prefix('admin')->name('admin.')->group(function () {
    Route::get('/', fn () => redirect()->route('admin.issues.index'))->name('home');
    Route::post('logout', [AuthController::class, 'logout'])->name('logout');

    Route::resource('issues', IssueController::class)->except('show');
    Route::post('issues/{issue}/publish', [IssueController::class, 'publish'])->name('issues.publish');
    Route::post('issues/{issue}/unpublish', [IssueController::class, 'unpublish'])->name('issues.unpublish');

    Route::get('issues/{issue}/pages', [PageController::class, 'index'])->name('pages.index');
    Route::post('issues/{issue}/pages', [PageController::class, 'store'])->name('pages.store');
    Route::post('issues/{issue}/pages/finalize', [PageController::class, 'finalize'])->name('pages.finalize');
    Route::post('issues/{issue}/pages/reset', [PageController::class, 'reset'])->name('pages.reset');

    Route::get('import', [ImportController::class, 'show'])->name('import');
    Route::post('import', [ImportController::class, 'store'])->name('import.store');
    Route::post('import/publish-ready', [ImportController::class, 'publishReady'])->name('import.publish');
    Route::get('proxy', [ImportController::class, 'proxy'])->name('proxy');

    Route::get('readers', [ReaderController::class, 'index'])->name('readers.index');
    Route::get('readers/installs', [ReaderController::class, 'installs'])->name('readers.installs');
    Route::get('readers/export', [ReaderController::class, 'export'])->name('readers.export');
    Route::delete('readers/{reader}', [ReaderController::class, 'destroy'])->name('readers.destroy');

    Route::post('institutions/import', [InstitutionController::class, 'import'])->name('institutions.import');
    Route::resource('institutions', InstitutionController::class)->except('show');
});
