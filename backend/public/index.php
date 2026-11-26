<?php

use Illuminate\Foundation\Application;
use Illuminate\Http\Request;

// Suppress PHP 8.5 deprecation warnings (PDO::MYSQL_ATTR_SSL_CA etc.)
// These break JSON API responses when output as HTML
error_reporting(E_ALL & ~E_DEPRECATED);
ini_set('display_errors', '0');

define('LARAVEL_START', microtime(true));

// Determine if the application is in maintenance mode...
if (file_exists($maintenance = __DIR__.'/../storage/framework/maintenance.php')) {
    require $maintenance;
}

// Register the Composer autoloader...
require __DIR__.'/../vendor/autoload.php';

// Bootstrap Laravel and handle the request...
/** @var Application $app */
$app = require_once __DIR__.'/../bootstrap/app.php';

$app->handleRequest(Request::capture());
