<?php

use App\Http\Controllers\Admin\AuthController;
use App\Http\Controllers\Admin\CommentController;
use App\Http\Controllers\Admin\ContributionController;
use App\Http\Controllers\Admin\FeedbackController;
use App\Http\Controllers\Admin\ImportController;
use App\Http\Controllers\Admin\InstitutionController;
use App\Http\Controllers\Admin\IssueController;
use App\Http\Controllers\Admin\NotificationController;
use App\Http\Controllers\Admin\PageController;
use App\Http\Controllers\Admin\ReaderController;
use App\Http\Controllers\Admin\SmritiController;
use App\Http\Controllers\ShareController;
use Illuminate\Support\Facades\Route;

// Full URLs via route(): Route::redirect() makes host-relative links that drop the /gagananchal-app folder.
Route::get('/', fn () => redirect()->route('admin.issues.index'));

// Linked from Google Play: how a reader deletes their account and data.
Route::view('account-deletion', 'account-deletion')->name('account-deletion');

// What a link shared from the app opens in a browser.
Route::get('read/{id}', [ShareController::class, 'show'])->whereNumber('id')->name('share');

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

    Route::get('smriti/add', [SmritiController::class, 'create'])->name('smriti.create');
    Route::post('smriti', [SmritiController::class, 'store'])->name('smriti.store');
    Route::get('smriti/thumbs/{issue}', [SmritiController::class, 'thumbs'])->name('smriti.thumbs');
    Route::post('smriti/{issue}/copy', [SmritiController::class, 'copyPages'])->name('smriti.copy');

    Route::get('issues/{issue}/pages', [PageController::class, 'index'])->name('pages.index');
    Route::post('issues/{issue}/pages', [PageController::class, 'store'])->name('pages.store');
    Route::post('issues/{issue}/pages/finalize', [PageController::class, 'finalize'])->name('pages.finalize');
    Route::post('issues/{issue}/pages/reset', [PageController::class, 'reset'])->name('pages.reset');

    Route::get('import', [ImportController::class, 'show'])->name('import');
    Route::post('import', [ImportController::class, 'store'])->name('import.store');
    Route::post('import/publish-ready', [ImportController::class, 'publishReady'])->name('import.publish');
    Route::post('import/{issue}/publish', [ImportController::class, 'publishOne'])->name('import.publish-one');
    Route::get('proxy', [ImportController::class, 'proxy'])->name('proxy');

    Route::get('readers', [ReaderController::class, 'index'])->name('readers.index');
    Route::get('readers/installs', [ReaderController::class, 'installs'])->name('readers.installs');
    Route::get('readers/export', [ReaderController::class, 'export'])->name('readers.export');
    Route::delete('readers/{reader}', [ReaderController::class, 'destroy'])->name('readers.destroy');

    Route::get('entries', [ContributionController::class, 'index'])->name('entries.index');
    Route::get('entries/export', [ContributionController::class, 'export'])->name('entries.export');
    Route::get('entries/periods', [ContributionController::class, 'periods'])->name('periods.index');
    Route::get('entries/periods/{key}', [ContributionController::class, 'editPeriod'])->where('key', '\d{4}-\d{2}')->name('periods.edit');
    Route::put('entries/periods/{key}', [ContributionController::class, 'updatePeriod'])->where('key', '\d{4}-\d{2}')->name('periods.update');
    Route::put('entries/sections', [ContributionController::class, 'sections'])->name('entries.sections');
    Route::get('entries/topics', [ContributionController::class, 'topics'])->name('topics.index');
    Route::get('entries/topics/new', [ContributionController::class, 'createTopic'])->name('topics.create');
    Route::post('entries/topics/list', [ContributionController::class, 'saveTopicList'])->name('topics.list');
    Route::post('entries/topics', [ContributionController::class, 'saveTopic'])->name('topics.store');
    Route::get('entries/topics/{topic}', [ContributionController::class, 'editTopic'])->name('topics.edit');
    Route::put('entries/topics/{topic}', [ContributionController::class, 'saveTopic'])->name('topics.update');
    Route::delete('entries/topics/{topic}', [ContributionController::class, 'destroyTopic'])->name('topics.destroy');
    Route::get('entries/{entry}', [ContributionController::class, 'show'])->name('entries.show');
    Route::put('entries/{entry}', [ContributionController::class, 'update'])->name('entries.update');
    Route::get('entries/{entry}/file', [ContributionController::class, 'file'])->name('entries.file');
    Route::delete('entries/{entry}', [ContributionController::class, 'destroy'])->name('entries.destroy');

    Route::get('feedback', [FeedbackController::class, 'index'])->name('feedback.index');
    Route::get('feedback/export', [FeedbackController::class, 'export'])->name('feedback.export');
    Route::get('feedback/{feedback}', [FeedbackController::class, 'show'])->name('feedback.show');
    Route::delete('feedback/{feedback}', [FeedbackController::class, 'destroy'])->name('feedback.destroy');

    Route::get('comments', [CommentController::class, 'index'])->name('comments.index');
    Route::put('comments/words', [CommentController::class, 'words'])->name('comments.words');
    Route::post('comments/{comment}/hide', [CommentController::class, 'hide'])->name('comments.hide');
    Route::post('comments/{comment}/keep', [CommentController::class, 'keep'])->name('comments.keep');
    Route::post('comments/reader/{reader}/toggle', [CommentController::class, 'toggleReader'])->name('comments.reader');

    Route::get('notifications', [NotificationController::class, 'index'])->name('notifications.index');
    Route::post('notifications/test/{device}', [NotificationController::class, 'test'])->name('notifications.test');

    Route::post('institutions/import', [InstitutionController::class, 'import'])->name('institutions.import');
    Route::resource('institutions', InstitutionController::class)->except('show');
});
