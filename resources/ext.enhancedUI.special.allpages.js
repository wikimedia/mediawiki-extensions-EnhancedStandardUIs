( function ( mw, $ ) {

	$( () => {
		require( './panel/AllPagesPanel.js' );
		/* eslint-disable-next-line no-jquery/no-global-selector */
		const $allPagesCnt = $( '#enhanced-ui-allpages-cnt' );
		const isMobile = $( window ).width() < 767;

		let namespaceId = 0;
		if ( mw.util.getParamValue( 'namespace' ) ) {
			namespaceId = parseInt( mw.util.getParamValue( 'namespace' ) );
		}
		const config = Object.assign( {}, mw.config.get( 'wgEnhancedAllPagesConfig' ), {
			mobileView: isMobile, namespaceId: namespaceId
		} );
		mw.loader.using( config.modules || [] ).then( () => {
			mw.hook( 'enhancedstandarduis.allpages.setup' ).fire( config );
			const allPagesPanel = new ext.enhancedUI.panel.AllPagesPanel( config );
			$allPagesCnt.append( allPagesPanel.$element );
		} ).catch( ( error ) => {
			mw.log.error( error );
			$allPagesCnt.append( $( '<p>' ).attr( 'role', 'alert' )
				.text( mw.msg( 'enhanced-standard-uis-allpages-initialization-error' ) ) );
		} );
	} );
}( mediaWiki, jQuery ) );
