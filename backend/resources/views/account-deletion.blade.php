<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Delete your Gagananchal app account · ICCR</title>
    <link rel="stylesheet" href="{{ asset('admin-assets/admin.css') }}?v=2">
</head>
<body>
<header class="topbar"><div class="brand">गगनांचल <small>Indian Council for Cultural Relations</small></div></header>
<main style="max-width:760px">
    <h1>Delete your Gagananchal app account</h1>
    <p class="sub">गगनांचल ऐप खाता हटाने की प्रक्रिया</p>

    <div class="card">
        <h2>In the app (fastest)</h2>
        <ol>
            <li>Open the <b>Gagananchal</b> app and go to the <b>Profile</b> tab.</li>
            <li>Tap <b>Delete my account</b> and confirm.</li>
        </ol>
        <p>Your account is deleted at once.</p>
        <p class="muted">ऐप खोलें → <b>Profile</b> → <b>Delete my account</b> दबाएँ और पुष्टि करें। आपका खाता तुरंत हट जाएगा।</p>
    </div>

    <div class="card">
        <h2>Without the app</h2>
        @if (config('gagananchal.support_email'))
            <p>Write to <a href="mailto:{{ config('gagananchal.support_email') }}?subject=Delete%20my%20Gagananchal%20app%20account">{{ config('gagananchal.support_email') }}</a>
                from the e-mail address you logged in with, or mention the mobile number you logged in with.
                We delete the account within 7 working days and reply to confirm.</p>
        @else
            <p>Write to ICCR with the e-mail address or mobile number you logged in with. We delete the account within 7 working days and reply to confirm.</p>
        @endif
    </div>

    <div class="card">
        <h2>What is deleted</h2>
        <ul>
            <li>Your name, e-mail address, mobile number and Google profile picture link</li>
            <li>Your saved location (GPS position and city)</li>
            <li>Your likes and comments, and your list of blocked readers</li>
            <li>Your login sessions and one-time passwords</li>
        </ul>
        <h2 class="mt">What is kept</h2>
        <p>An anonymous count that the app was installed, with the approximate city, and no link to you.
            Bookmarks and reading position are stored only on your phone and are removed when you uninstall the app.
            Articles, poems and forms you sent through the <b>Submit</b> tab (रचना भेजें) are kept by the Gagananchal team with the contact details written in them; to have them removed, write to ICCR with the Registration ID.</p>
    </div>
</main>
</body>
</html>
