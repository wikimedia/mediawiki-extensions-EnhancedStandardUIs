ext = ext || {};
ext.enhancedUI = ext.enhancedUI || {};
ext.enhancedUI.panel = ext.enhancedUI.panel || {};

const providerDescriptors = require( '../config/providers.json' );

require( '../widget/provider/WatchlistItemProvider.js' );
require( '../widget/WatchlistTab.js' );

/**
 * Top-level panel of the enhanced Special:EditWatchlist page: a search box plus an
 * IndexLayout with one tab per registered provider (pages, categories, namespaces, …).
 *
 * @param {Object} cfg providers: array of server-side provider descriptors
 */
ext.enhancedUI.panel.WatchlistPanel = function ( cfg ) {
	ext.enhancedUI.panel.WatchlistPanel.super.apply( this, [ { expanded: false } ] );
	this.$element.addClass( 'enhanced-ui-watchlist-panel' );

	this.providerDescriptors = cfg.providers || [];
	this.tabs = [];

	this.searchWidget = new OO.ui.SearchInputWidget( {
		icon: 'search'
	} );
	this.searchWidget.connect( this, { change: 'onFilter' } );

	this.indexLayout = new OO.ui.IndexLayout( {
		expanded: false,
		framed: false,
		autoFocus: false
	} );

	this.setupTabs();
	this.indexLayout.connect( this, { set: 'onTabSet' } );
	$( window ).on( 'hashchange', this.onHashChange.bind( this ) );
	this.$element.append(
		this.makeHeader(),
		this.makeSearch(),
		this.indexLayout.$element
	);
};

OO.inheritClass( ext.enhancedUI.panel.WatchlistPanel, OO.ui.PanelLayout );

/**
 * "View changes on watchlist" link, always aligned to the right above the tabs.
 *
 * @return {jQuery}
 */
ext.enhancedUI.panel.WatchlistPanel.prototype.makeHeader = function () {
	const button = new OO.ui.ButtonWidget( {
		href: mw.util.getUrl( 'Special:Watchlist' ),
		label: mw.message( 'enhanced-standard-uis-watchlist-view-changes' ).text(),
		framed: false,
		flags: [ 'progressive' ],
		classes: [ 'enhanced-ui-watchlist-view-changes' ]
	} );
	return $( '<div>' )
		.addClass( 'enhanced-ui-watchlist-header' )
		.append( button.$element );
};

/**
 * @return {jQuery}
 */
ext.enhancedUI.panel.WatchlistPanel.prototype.makeSearch = function () {
	const field = new OO.ui.FieldLayout( this.searchWidget, {
		label: mw.message( 'enhanced-standard-uis-watchlist-search-label' ).text(),
		align: 'top'
	} );
	return $( '<div>' )
		.addClass( 'enhanced-ui-watchlist-filter-cnt' )
		.append( field.$element );
};

ext.enhancedUI.panel.WatchlistPanel.prototype.setupTabs = function () {
	const tabPanels = [];

	this.providerDescriptors.forEach( ( descriptor ) => {
		const ProviderClass = this.resolveProviderClass( descriptor.providerClass );
		const provider = new ProviderClass( {
			key: descriptor.key,
			title: descriptor.title,
			icon: descriptor.icon,
			addItemsUrl: descriptor.addItemsUrl
		} );
		const tab = new ext.enhancedUI.widget.WatchlistTab( { provider: provider } );
		this.tabs.push( tab );
		tabPanels.push( tab );
	} );

	this.indexLayout.addTabPanels( tabPanels );

	const initialTab = this.getTabFromHash() || this.tabs[ 0 ];
	if ( initialTab ) {
		this.indexLayout.setTabPanel( initialTab.getName() );
		initialTab.ensureLoaded();
	}

	this.onFilter( this.searchWidget.getValue() );
};

/**
 * @param {string|null} name Dotted global path, e.g. "ext.enhancedUI.watchlist.provider.Page"
 * @return {Function} The provider constructor, or the base provider as fallback
 */
ext.enhancedUI.panel.WatchlistPanel.prototype.resolveProviderClass = function ( name ) {
	const base = ext.enhancedUI.watchlist.provider.WatchlistItemProvider;
	if ( !name ) {
		return base;
	}
	let resolved = window;
	const parts = name.split( '.' );
	for ( let i = 0; i < parts.length; i++ ) {
		if ( resolved === undefined || resolved === null ) {
			return base;
		}
		resolved = resolved[ parts[ i ] ];
	}
	return typeof resolved === 'function' ? resolved : base;
};

ext.enhancedUI.panel.WatchlistPanel.prototype.onTabSet = function ( tabPanel ) {
	if ( !tabPanel ) {
		return;
	}
	if ( typeof tabPanel.ensureLoaded === 'function' ) {
		tabPanel.ensureLoaded();
	}
	this.updateHash( tabPanel.getName() );
};

/**
 * The selected tab is kept in the URL hash (e.g. `#books`), so that a reload or a shared
 * link opens the same tab.
 *
 * @return {ext.enhancedUI.widget.WatchlistTab|null} Tab named by the hash, if any
 */
ext.enhancedUI.panel.WatchlistPanel.prototype.getTabFromHash = function () {
	let name;
	try {
		name = decodeURIComponent( location.hash.slice( 1 ) );
	} catch ( e ) {
		return null;
	}
	return this.tabs.find( ( tab ) => tab.getName() === name ) || null;
};

/**
 * Uses replaceState rather than assigning location.hash: switching tabs should neither add
 * a history entry per click nor scroll to an element that happens to carry that id.
 *
 * @param {string} name
 */
ext.enhancedUI.panel.WatchlistPanel.prototype.updateHash = function ( name ) {
	const hash = '#' + encodeURIComponent( name );
	if ( location.hash === hash ) {
		return;
	}
	const url = new URL( location.href );
	url.hash = hash;
	history.replaceState( history.state, '', url.toString() );
};

/**
 * Follow a hash edited by hand in the address bar.
 */
ext.enhancedUI.panel.WatchlistPanel.prototype.onHashChange = function () {
	const tab = this.getTabFromHash();
	if ( tab && tab !== this.indexLayout.getCurrentTabPanel() ) {
		this.indexLayout.setTabPanel( tab.getName() );
	}
};

/**
 * The search applies to every tab, not just the visible one. Tabs that are not loaded yet
 * remember the query and apply it once their items arrive.
 *
 * @param {string} value
 */
ext.enhancedUI.panel.WatchlistPanel.prototype.onFilter = function ( value ) {
	this.tabs.forEach( ( tab ) => {
		tab.filter( value );
	} );
};

$( () => {
	// eslint-disable-next-line no-jquery/no-global-selector
	const $panelCnt = $( '#enhanced-ui-watchlist-panel' );
	const panel = new ext.enhancedUI.panel.WatchlistPanel( {
		providers: providerDescriptors || []
	} );
	$panelCnt.empty().removeAttr( 'aria-busy' ).append( panel.$element );
} );
